export const APPOINTMENT_STATUSES = ['REQUESTED', 'ACCEPTED', 'REJECTED', 'COMPLETED'];

export function statusChangeError(current, next, noteCount) {
  if (!APPOINTMENT_STATUSES.includes(next)) {
    return 'status must be ACCEPTED, REJECTED, or COMPLETED';
  }

  if (next === 'ACCEPTED' || next === 'REJECTED') {
    if (current !== 'REQUESTED') {
      return `Only a REQUESTED appointment can be marked ${next}`;
    }
    return null;
  }

  if (next === 'COMPLETED') {
    if (current !== 'ACCEPTED') {
      return 'Only an ACCEPTED appointment can be marked COMPLETED';
    }
    if (noteCount < 1) {
      return 'Add a doctor note before marking the appointment completed';
    }
    return null;
  }

  return 'Patients cannot change appointment status, and REQUESTED is not a valid update';
}
