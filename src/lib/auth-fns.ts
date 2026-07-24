import { createServerFn } from "@tanstack/react-start";
import { setCookie, deleteCookie, getCookie } from "@tanstack/start-server-core";
import { queryOne, executeInsert } from "~/db.server";
import {
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  COOKIE_NAME,
} from "~/lib/auth.server";

export const signupFn = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) => d as { email: string; password: string; display_name?: string },
  )
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const password = data.password.trim();
    const display_name = data.display_name?.trim() || "";

    if (!email || !password) {
      return { error: "Email and password are required" };
    }
    if (password.length < 8) {
      return { error: "Password must be at least 8 characters" };
    }
    if (!email.includes("@")) {
      return { error: "Please enter a valid email" };
    }

    const existing = queryOne<{ id: string }>(
      "SELECT id FROM users WHERE email = ?",
      [email],
    );
    if (existing) {
      return { error: "An account with this email already exists" };
    }

    const id = crypto.randomUUID();
    const password_hash = await hashPassword(password);

    executeInsert(
      "INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
      [id, email, password_hash, display_name],
    );

    const token = await createToken({ id, email, display_name });

    setCookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return { success: true };
  });

export const loginFn = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) => d as { email: string; password: string },
  )
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const password = data.password.trim();

    if (!email || !password) {
      return { error: "Email and password are required" };
    }

    const user = queryOne<{
      id: string;
      email: string;
      password_hash: string;
      display_name: string;
    }>(
      "SELECT id, email, password_hash, display_name FROM users WHERE email = ?",
      [email],
    );

    if (!user) {
      return { error: "Invalid email or password" };
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return { error: "Invalid email or password" };
    }

    const token = await createToken({
      id: user.id,
      email: user.email,
      display_name: user.display_name,
    });

    setCookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return { success: true };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  deleteCookie(COOKIE_NAME, { path: "/" });
  return { success: true };
});

export const getMe = createServerFn({ method: "GET" }).handler(async () => {
  const token = getCookie(COOKIE_NAME);
  if (!token) return null;
  const user = await verifyToken(token);
  return user;
});
