export interface RegistrationInput {
  gameName: string;
  shortId: string;
  allianceId: number;
  username: string;
  password: string;
  confirmPassword: string;
  registrationType: "player" | "leader";
}

export function validateRegistration(
  data: RegistrationInput
): string | null {

  if (!data || typeof data !== "object") {
    return "Invalid registration data";
  }

  if (!["player", "leader"].includes(data.registrationType)) {
    return "Invalid registration type";
  }

  if (
    typeof data.gameName !== "string" ||
    !data.gameName.trim() ||
    data.gameName.length > 100
  ) {
    return "Enter a valid in-game name";
  }

  if (
    typeof data.shortId !== "string" ||
    !/^[a-zA-Z0-9]+$/.test(data.shortId)
  ) {
    return "Short ID must contain only letters and numbers";
  }

  if (
    !Number.isSafeInteger(data.allianceId) ||
    data.allianceId < 1
  ) {
    return "Select an alliance";
  }

  if (
    typeof data.username !== "string" ||
    !/^[a-zA-Z0-9_.-]{3,50}$/.test(data.username)
  ) {
    return "Enter a valid username";
  }

  if (
    typeof data.password !== "string" ||
    data.password.length < 15 ||
    data.password.length > 128
  ) {
    return "Password must contain 15 to 128 characters";
  }

  if (data.password !== data.confirmPassword) {
    return "Passwords do not match";
  }

  return null;
}
