import { riderApi } from "./client";
import { DeliveryAssignment, RiderProfile } from "../types";

export async function requestRiderOtp(phoneNumber: string) {
  const { data } = await riderApi.post("auth/otp/request/", {
    phone_number: phoneNumber,
  });
  return data as { phone_number: string; resend_cooldown_seconds: number };
}

export async function verifyRiderLogin(phoneNumber: string, otp: string) {
  const { data } = await riderApi.post<{
    access: string;
    refresh: string;
    rider: RiderProfile;
  }>("rider/auth/login/", { phone_number: phoneNumber, otp });
  return data;
}

export async function fetchRiderProfile(): Promise<RiderProfile> {
  const { data } = await riderApi.get<RiderProfile>("rider/me/");
  return data;
}

export async function setRiderDutyStatus(isOnline: boolean): Promise<RiderProfile> {
  const { data } = await riderApi.patch<RiderProfile>("rider/status/", {
    is_online: isOnline,
  });
  return data;
}

export async function fetchAssignments(): Promise<DeliveryAssignment[]> {
  const { data } = await riderApi.get<DeliveryAssignment[]>("rider/assignments/");
  return data;
}

export async function updateAssignmentStatus(
  assignmentId: number,
  status: "accepted" | "rejected" | "picked_up" | "delivered"
): Promise<DeliveryAssignment> {
  const { data } = await riderApi.patch<DeliveryAssignment>(
    `rider/assignments/${assignmentId}/`,
    { status }
  );
  return data;
}

export async function sendRiderLocation(
  latitude: number,
  longitude: number,
  assignmentId?: number
) {
  await riderApi.post("rider/location/", {
    latitude: latitude.toFixed(6),
    longitude: longitude.toFixed(6),
    assignment_id: assignmentId ?? null,
  });
}

export async function fetchRiderHistory(): Promise<DeliveryAssignment[]> {
  const { data } = await riderApi.get<DeliveryAssignment[]>("rider/history/");
  return data;
}
