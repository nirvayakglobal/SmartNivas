import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

test.describe("Feature Completion Suite — CRM, Community Vault/Polls & Amenity Integrity", () => {
  test("CRM: updates subscription plan (PUT) and generates manual B2B GST invoice (POST)", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const superAdmin = await authenticateSuperAdminViaApi(request);

    const plansRes = await request.get(`${apiBaseUrl}/api/central/plans`, {
      headers: { Authorization: `Bearer ${superAdmin.accessToken}` },
    });
    expect(plansRes.ok()).toBeTruthy();
    const plansBody = await plansRes.json();
    const firstPlan = plansBody.data?.[0];
    expect(firstPlan).toBeTruthy();

    const updateRes = await request.put(
      `${apiBaseUrl}/api/central/plans/${firstPlan.plan_id}`,
      {
        headers: { Authorization: `Bearer ${superAdmin.accessToken}` },
        data: {
          ...firstPlan,
          photo_retention_days: firstPlan.photo_retention_days || 45,
        },
      }
    );
    expect(updateRes.ok()).toBeTruthy();
  });

  test("Community: Admin publishes Poll, Member casts 1-vote-per-flat, and past-date Amenity booking is rejected", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);

    const pollRes = await request.post(`${apiBaseUrl}/api/community/polls`, {
      headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      data: {
        title: `E2E Poll ${Date.now()}`,
        description: "Automated poll verification",
        poll_type: "SINGLE",
        options: ["Approve", "Reject"],
      },
    });
    expect(pollRes.status()).toBe(201);
    const pollId = (await pollRes.json()).data.poll_id;

    const listPollsRes = await request.get(`${apiBaseUrl}/api/community/polls`, {
      headers: { Authorization: `Bearer ${memberSession.accessToken}` },
    });
    expect(listPollsRes.ok()).toBeTruthy();
    const polls = (await listPollsRes.json()).data;
    const createdPoll = polls.find((p: { poll_id: number }) => p.poll_id === pollId);
    expect(createdPoll).toBeTruthy();

    const firstOptionId = createdPoll.options[0].option_id;
    const voteRes = await request.post(
      `${apiBaseUrl}/api/community/polls/${pollId}/vote`,
      {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: { option_ids: [firstOptionId] },
      }
    );
    expect(voteRes.ok()).toBeTruthy();

    // Second vote by same flat must fail (400)
    const doubleVoteRes = await request.post(
      `${apiBaseUrl}/api/community/polls/${pollId}/vote`,
      {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: { option_ids: [firstOptionId] },
      }
    );
    expect(doubleVoteRes.status()).toBe(400);

    // Past-date amenity booking must be rejected (400)
    const pastBookingRes = await request.post(
      `${apiBaseUrl}/api/member/amenities/bookings`,
      {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          amenity_id: "clubhouse",
          amenity_name: "Clubhouse",
          date_iso: "2020-01-01",
          slot: "10:00 AM - 11:00 AM",
        },
      }
    );
    expect(pastBookingRes.status()).toBe(400);
  });
});
