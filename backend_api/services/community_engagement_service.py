"""
Community Engagement Service for Smart Nivas
Business logic layer for Amenities Catalog, Polls & Voting, Document Vault, and Emergency Contacts.
"""

import re
from typing import Any, Dict, List, Optional, Tuple

from backend_api.repositories.community_engagement_repository import (
    CommunityEngagementRepository,
)
from backend_api.services.file_storage_service import (
    delete_uploaded_file_if_local,
    save_data_url_or_keep_url,
)


class CommunityEngagementService:
    """Orchestrates society-level amenities, polls, document vault, and emergency contacts."""

    def __init__(
        self,
        repository: Optional[CommunityEngagementRepository] = None,
    ) -> None:
        self._repository = repository or CommunityEngagementRepository()

    # -------------------------------------------------------------------------
    # Amenities Catalog & Booking Approval
    # -------------------------------------------------------------------------

    def list_amenities(self, society_id: int) -> List[Dict[str, Any]]:
        return self._repository.list_society_amenities(society_id)

    def save_amenity(
        self, society_id: int, payload: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        amenity_name = str(payload.get("amenity_name") or "").strip()
        if not amenity_name:
            return False, "Amenity name is required.", None
        raw_id = str(payload.get("amenity_id") or "").strip().lower()
        amenity_id = re.sub(r"[^a-z0-9_]+", "_", raw_id or amenity_name.lower()).strip("_")
        if not amenity_id:
            return False, "Valid amenity identifier is required.", None

        rental_fee = max(0.0, float(payload.get("rental_fee_inr") or 0))
        deposit = max(0.0, float(payload.get("deposit_inr") or 0))
        weekly_quota = max(1, int(payload.get("weekly_quota") or 2))
        capacity_label = str(payload.get("capacity_label") or "15 Guests").strip()
        description = str(payload.get("description") or "").strip()
        is_active = bool(payload.get("is_active", True))

        saved = self._repository.upsert_society_amenity(
            society_id=society_id,
            amenity_id=amenity_id,
            amenity_name=amenity_name,
            capacity_label=capacity_label,
            rental_fee_inr=rental_fee,
            deposit_inr=deposit,
            weekly_quota=weekly_quota,
            description=description,
            is_active=is_active,
        )
        return True, "Amenity saved successfully.", saved

    def update_booking_status(
        self, society_id: int, booking_id: int, status: str
    ) -> Tuple[bool, str]:
        normalized = str(status or "").strip().upper()
        if normalized not in {"CONFIRMED", "PENDING", "CANCELLED"}:
            return False, "Booking status must be CONFIRMED, PENDING, or CANCELLED."
        updated = self._repository.update_amenity_booking_status(
            society_id=society_id, booking_id=booking_id, booking_status=normalized
        )
        if not updated:
            return False, "Amenity booking not found."
        return True, f"Booking marked as {normalized}."

    # -------------------------------------------------------------------------
    # Polls & Voting
    # -------------------------------------------------------------------------

    def list_polls(
        self, society_id: int, flat_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        return self._repository.list_polls_with_results(society_id, flat_id=flat_id)

    def create_poll(
        self, society_id: int, user_id: int, payload: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[int]]:
        title = str(payload.get("title") or "").strip()
        description = str(payload.get("description") or "").strip()
        poll_type = str(payload.get("poll_type") or "SINGLE").strip().upper()
        if poll_type not in {"SINGLE", "MULTIPLE"}:
            poll_type = "SINGLE"
        is_public_results = bool(payload.get("is_public_results", True))
        closes_at = payload.get("closes_at") or None
        raw_options = payload.get("options") or []
        clean_options = [
            str(opt).strip() for opt in raw_options if str(opt).strip()
        ]
        if not title:
            return False, "Poll title is required.", None
        if len(clean_options) < 2:
            return False, "At least two poll options are required.", None

        poll_id = self._repository.create_poll(
            society_id=society_id,
            created_by_user_id=user_id,
            title=title,
            description=description,
            poll_type=poll_type,
            is_public_results=is_public_results,
            closes_at=str(closes_at) if closes_at else None,
            option_labels=clean_options,
        )
        return True, "Poll published successfully.", poll_id

    def toggle_poll_status(
        self, society_id: int, poll_id: int, poll_status: str
    ) -> Tuple[bool, str]:
        normalized = str(poll_status or "").strip().upper()
        if normalized not in {"OPEN", "CLOSED"}:
            return False, "Poll status must be OPEN or CLOSED."
        updated = self._repository.update_poll_status(society_id, poll_id, normalized)
        if not updated:
            return False, "Poll not found."
        return True, f"Poll marked as {normalized}."

    def vote_on_poll(
        self,
        society_id: int,
        poll_id: int,
        flat_id: int,
        user_id: int,
        option_ids: List[int],
    ) -> Tuple[bool, str]:
        if not option_ids:
            return False, "Please select at least one option."
        result_code = self._repository.cast_flat_vote(
            society_id=society_id,
            poll_id=poll_id,
            flat_id=flat_id,
            user_id=user_id,
            option_ids=[int(oid) for oid in option_ids],
        )
        error_map = {
            "POLL_NOT_FOUND": "Poll not found.",
            "POLL_CLOSED": "This poll is closed for voting.",
            "ALREADY_VOTED": "Your flat has already cast its vote on this poll.",
            "SINGLE_CHOICE_REQUIRED": "This poll allows selecting only one option.",
            "INVALID_OPTION": "One or more selected options are invalid.",
        }
        if result_code != "OK":
            return False, error_map.get(result_code, "Could not record vote.")
        return True, "Vote recorded for your flat."

    # -------------------------------------------------------------------------
    # Society Document Vault
    # -------------------------------------------------------------------------

    def list_documents(
        self, society_id: int, resident_type: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        is_tenant_role = str(resident_type or "").upper() in {
            "TENANT",
            "TENANT_FAMILY",
        }
        return self._repository.list_society_documents(
            society_id=society_id,
            include_owner_only=not is_tenant_role,
        )

    def upload_document(
        self, society_id: int, user_id: int, payload: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[int]]:
        document_title = str(payload.get("document_title") or "").strip()
        folder_name = str(payload.get("folder_name") or "General").strip()
        file_name = str(payload.get("file_name") or "document.pdf").strip()
        raw_file_data = payload.get("file_data_url") or payload.get("file_url")
        access_scope = str(payload.get("access_scope") or "RESIDENT_TENANT").upper()
        if access_scope not in {"RESIDENT_TENANT", "OWNER_ONLY"}:
            access_scope = "RESIDENT_TENANT"
        file_size_label = str(payload.get("file_size_label") or "").strip()

        if not document_title or not raw_file_data:
            return False, "document_title and file_data_url are required.", None

        stored_url = save_data_url_or_keep_url(
            value=str(raw_file_data),
            society_id=society_id,
            category="documents",
            filename_prefix="soc_doc",
            original_filename=file_name,
        )
        if not stored_url:
            return False, "Failed to persist document.", None

        doc_id = self._repository.create_society_document(
            society_id=society_id,
            folder_name=folder_name,
            document_title=document_title,
            file_name=file_name,
            file_url=stored_url,
            file_size_label=file_size_label or "Document",
            access_scope=access_scope,
            uploaded_by_user_id=user_id,
        )
        return True, "Society document uploaded.", doc_id

    def delete_document(self, society_id: int, document_id: int) -> Tuple[bool, str]:
        deleted_url = self._repository.delete_society_document(society_id, document_id)
        if deleted_url is None:
            return False, "Document not found."
        delete_uploaded_file_if_local(deleted_url)
        return True, "Document removed."

    # -------------------------------------------------------------------------
    # Emergency Contacts
    # -------------------------------------------------------------------------

    def list_emergency_contacts(self, society_id: int) -> List[Dict[str, Any]]:
        return self._repository.list_emergency_contacts(society_id)

    def create_emergency_contact(
        self, society_id: int, payload: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[int]]:
        title = str(payload.get("title") or "").strip()
        phone_number = str(payload.get("phone_number") or "").strip()
        subtitle = str(payload.get("subtitle") or "").strip()
        icon_name = str(payload.get("icon_name") or "call-outline").strip()
        sort_order = int(payload.get("sort_order") or 0)
        if not title or not phone_number:
            return False, "Contact title and phone_number are required.", None
        contact_id = self._repository.create_emergency_contact(
            society_id=society_id,
            title=title,
            subtitle=subtitle,
            phone_number=phone_number,
            icon_name=icon_name,
            sort_order=sort_order,
        )
        return True, "Emergency contact added.", contact_id

    def delete_emergency_contact(
        self, society_id: int, contact_id: int
    ) -> Tuple[bool, str]:
        deleted = self._repository.delete_emergency_contact(society_id, contact_id)
        if not deleted:
            return False, "Emergency contact not found."
        return True, "Emergency contact removed."
