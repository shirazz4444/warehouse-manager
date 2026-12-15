import "server-only";
import { redirect } from "next/navigation";
import { ForbiddenError, NotFoundError, UnauthorizedError, BadRequestError } from "@/lib/apiResponse";
import { db } from "@/prisma/db";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { hashPassword, verifyPassword } from "@/lib/passwordSecurity";
import type { Role } from "@/types/user";
import type { ChangePasswordInput } from "@/schemas/password";

export type Session = {
    userId: string;
    role: Role;
};

const COOKIE_NAME = "session";
const SESSION_DAYS = 7; // you have to re-login after 7 days

// TODO: confirm these are the actual path names once the frontend is implemented
const ROLE_HOME: Record<Role, string> = {
    ADMIN: "/dashboard",
    WAREHOUSE_MANAGER: "/dashboard",
    INVENTORY_STAFF: "/stock",
    SALES_STAFF: "/sales-orders",
};

// #region SESSION HANDLING

function secretKey(): Uint8Array {
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
    return new TextEncoder().encode(secret);
}

async function readUserId(): Promise<string | null> {
    const token = (await cookies()).get(COOKIE_NAME)?.value;
    if (!token) return null;

    const key = secretKey();
    try {
        const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
        return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
        return null;
    }
}

export async function getSession(): Promise<Session | null> {
    const userId = await readUserId();
    if (!userId) return null;

    const user = await db.orm.public.User.first({ id: userId });
    if (!user || !user.isActive) return null;

    return { userId: user.id, role: user.role };
}

export async function getCurrentUser() {
    const session = await getSession();
    if (!session) throw new UnauthorizedError();

    const user = await db.orm.public.User.first({ id: session.userId });
    if (!user) throw new UnauthorizedError();
    return {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        home: ROLE_HOME[user.role],
    };
}

// #endregion SESSION HANDLING

// #region LOGIN/LOGOUT

export async function login(email: string, password: string): Promise<{ role: Role; home: string }> {
    const user = await db.orm.public.User.where({ email: email.toLowerCase() }).first();
    const passwordOk = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !passwordOk) throw new UnauthorizedError("Invalid email or password");

    if (!user.isActive) {
        throw new ForbiddenError("Your account has been deactivated. Please contact an admin.");
    }

    const token = await new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(user.id)
        .setIssuedAt()
        .setExpirationTime(`${SESSION_DAYS}d`)
        .sign(secretKey());

    (await cookies()).set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DAYS * 24 * 60 * 60,
    });

    return { role: user.role, home: ROLE_HOME[user.role] };
}

export async function logout(): Promise<void> {
    (await cookies()).delete(COOKIE_NAME);
}

// #endregion LOGIN/LOGOUT

// lets any logged-in user change their own password; requires their current password
export async function changeOwnPassword(input: ChangePasswordInput, session: Session): Promise<void> {
    const user = await db.orm.public.User.where({ id: session.userId }).first();
    if (!user) throw new NotFoundError("User not found");

    // a 400 and not a 401 so that the client doesn't treat a typo as being logged out
    const currentOk = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!currentOk) {
        throw new BadRequestError("Current password is incorrect", { currentPassword: ["Current password is incorrect"] });
    }

    const passwordHash = await hashPassword(input.newPassword);
    await db.orm.public.User.where({ id: session.userId }).update({ passwordHash });
}

// for API route handlers: when trying to access a forbidden route, throws an error which handle() turns into 401 or 403
export async function requireApiRole(...roles: Role[]): Promise<Session> {
    const session = await getSession();
    if (!session) throw new UnauthorizedError();
    if (!roles.includes(session.role)) throw new ForbiddenError();
    return session;
}

// for protected pages: redirects to /login if not logged in, otherwise redirects to the role's home if the route is not allowed for that role
export async function requireRole(...roles: Role[]): Promise<Session> {
    const session = await getSession();
    if (!session) redirect("/login");
    if (!roles.includes(session.role)) redirect(ROLE_HOME[session.role]);
    return session;
}

// for the login page: logged-in users get bounced to their home
export async function redirectIfAuthenticated(): Promise<void> {
    const session = await getSession();
    if (session) redirect(ROLE_HOME[session.role]);
}

// for the root page "/": logged out goes to /login, otherwise to the role's home
export async function redirectToHome(): Promise<never> {
    const session = await getSession();
    redirect(session ? ROLE_HOME[session.role] : "/login");
}