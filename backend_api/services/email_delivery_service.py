"""
Email Delivery Service for Smart Nivas
Single-responsibility service for sending transactional OTP emails via SMTP,
with a clean DEBUG_FALLBACK when SMTP is not enabled/configured.
"""

from email.message import EmailMessage
import smtplib
from typing import Tuple

from backend_api.environment_configuration import (
    ApplicationEnvironmentConfiguration,
    global_application_configuration,
)


class EmailDeliveryService:
    """
    Sends transactional verification and password-reset OTP emails.
    """

    def __init__(
        self,
        config: ApplicationEnvironmentConfiguration = global_application_configuration,
    ) -> None:
        self._config: ApplicationEnvironmentConfiguration = config

    def is_smtp_configured(self) -> bool:
        """Returns True when SMTP delivery is explicitly enabled and configured."""
        return bool(self._config.smtp_enabled and self._config.smtp_host)

    def send_otp_email(
        self,
        recipient_email: str,
        otp_code: str,
        purpose: str = "MEMBER_REGISTRATION",
    ) -> Tuple[bool, str]:
        """
        Delivers a 6-digit OTP to recipient_email.
        Returns (delivered_via_smtp, status_detail).
        """
        if not self.is_smtp_configured():
            return False, "SMTP_NOT_ENABLED"

        is_reset = str(purpose or "").upper() == "PASSWORD_RESET"
        subject = (
            "Smart Nivas Password Reset OTP"
            if is_reset
            else "Smart Nivas Registration Verification OTP"
        )
        action_label = "reset your Smart Nivas password" if is_reset else "complete your Smart Nivas registration"

        message = EmailMessage()
        message["Subject"] = subject
        message["From"] = self._config.smtp_from_email or self._config.smtp_username
        message["To"] = recipient_email
        message.set_content(
            f"Hello,\n\n"
            f"Your 6-digit Smart Nivas OTP is: {otp_code}\n\n"
            f"Use this OTP to {action_label}. This code is valid for 10 minutes.\n\n"
            f"If you did not request this, please ignore this email.\n\n"
            f"Regards,\nSmart Nivas"
        )

        try:
            if self._config.smtp_port == 465:
                with smtplib.SMTP_SSL(
                    self._config.smtp_host, self._config.smtp_port, timeout=15
                ) as smtp_client:
                    if self._config.smtp_username and self._config.smtp_password:
                        smtp_client.login(
                            self._config.smtp_username, self._config.smtp_password
                        )
                    smtp_client.send_message(message)
            else:
                with smtplib.SMTP(
                    self._config.smtp_host, self._config.smtp_port, timeout=15
                ) as smtp_client:
                    if self._config.smtp_use_tls:
                        smtp_client.starttls()
                    if self._config.smtp_username and self._config.smtp_password:
                        smtp_client.login(
                            self._config.smtp_username, self._config.smtp_password
                        )
                    smtp_client.send_message(message)
            return True, "EMAIL_SENT"
        except Exception as smtp_err:
            return False, f"SMTP_ERROR: {smtp_err}"
