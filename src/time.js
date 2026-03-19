export function nowIso() {
  return new Date().toISOString();
}

export function addHours(dateLike, hours) {
  return new Date(new Date(dateLike).getTime() + hours * 60 * 60 * 1000).toISOString();
}

export function addMinutes(dateLike, minutes) {
  return new Date(new Date(dateLike).getTime() + minutes * 60 * 1000).toISOString();
}

export function isExpired(dateLike) {
  return new Date(dateLike).getTime() < Date.now();
}

export function formatDisplay(dateLike) {
  return new Date(dateLike).toLocaleString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
