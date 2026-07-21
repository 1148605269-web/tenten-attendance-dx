type StaffAuthConfig = {
  serviceRoleKey: string;
  loginPepper: string;
  appUrl: string;
};

function requiredServerValue(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export function getStaffAuthConfig(): StaffAuthConfig {
  const loginPepper = requiredServerValue("STAFF_LOGIN_PEPPER");
  if (Buffer.byteLength(loginPepper, "utf8") < 32) {
    throw new Error("STAFF_LOGIN_PEPPER must be at least 32 bytes.");
  }

  const appUrl = requiredServerValue("NEXT_PUBLIC_APP_URL");
  const parsedAppUrl = new URL(appUrl);
  if (!/^https?:$/.test(parsedAppUrl.protocol)) {
    throw new Error("NEXT_PUBLIC_APP_URL must use http or https.");
  }

  return {
    serviceRoleKey: requiredServerValue("SUPABASE_SERVICE_ROLE_KEY"),
    loginPepper,
    appUrl: parsedAppUrl.origin
  };
}
