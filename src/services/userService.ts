import { randomInt } from "node:crypto";
import { db } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { hashPassword } from "@/lib/passwordSecurity";
import { assertRole, likePattern } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { Role } from "@/types/user";
import type { CreateUserInput, ListUsersFilters, UpdateUserInput } from "@/schemas/user";

// autogenerates a password: 12 chars alphanumeric-only and lookalike characters excluded
const PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function generatePassword(length = 12): string {
    return Array.from({ length }, () => PASSWORD_CHARS[randomInt(PASSWORD_CHARS.length)]).join("");
}

// only these roles are assigned to warehouses, so only they have assignedWarehouseIds
const WAREHOUSE_ROLES: Role[] = ["WAREHOUSE_MANAGER", "INVENTORY_STAFF"];
const hasAssignments = (role: Role) => WAREHOUSE_ROLES.includes(role);

function toSummary(
    u: {
        id: string;
        fullName: string;
        email: string;
        phone: string | null;
        role: Role;
        isActive: boolean;
        createdAt: Date;
    },
    warehouseIds: string[] = []
) {
    return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        ...(hasAssignments(u.role) && { assignedWarehouseIds: warehouseIds }),
        createdAt: u.createdAt,
    };
}

// #region READ OPERATIONS

export async function listUsers(filters: ListUsersFilters, session: Session) {
    assertRole(session, "ADMIN");
    const { search, role, isActive, page, limit } = filters;

    let query = db.orm.public.User.where({});
    if (role) query = query.where({ role });
    if (isActive !== undefined) query = query.where({ isActive });

    if (search) {
        const pattern = likePattern(search);
        query = query.where((u) => or(u.fullName.ilike(pattern), u.email.ilike(pattern)));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(u) => u.fullName.asc(), (u) => u.id.asc()])
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const userIds = rows.filter((u) => hasAssignments(u.role)).map((u) => u.id);
    const assignments =
        userIds.length > 0 ? await db.orm.public.WarehouseUser.where((w) => w.userId.in(userIds)).all() : [];

    const warehouseIdsByUser = new Map<string, string[]>();
    for (const a of assignments) {
        warehouseIdsByUser.set(a.userId, [...(warehouseIdsByUser.get(a.userId) ?? []), a.warehouseId]);
    }

    return { items: rows.map((u) => toSummary(u, warehouseIdsByUser.get(u.id))), total, page, limit };
}

export async function getUser(userId: string, session: Session) {
    assertRole(session, "ADMIN");

    const user = await db.orm.public.User.where({ id: userId }).first();
    if (!user) throw new NotFoundError("User not found");

    // admins and sales staff have no assignments
    if (!hasAssignments(user.role)) return toSummary(user);

    const assignments = await db.orm.public.WarehouseUser.where({ userId }).include("warehouse").all();

    return {
        ...toSummary(
            user,
            assignments.map((a) => a.warehouseId)
        ),
        // names for display
        assignedWarehouses: assignments.map((a) => ({ id: a.warehouse.id, name: a.warehouse.name })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

// warehouse assignments are managed from warehouseService, so a new user starts with none
export async function createUser(input: CreateUserInput, session: Session) {
    assertRole(session, "ADMIN");

    const email = input.email.toLowerCase();
    const password = generatePassword();
    const passwordHash = await hashPassword(password);

    return db.transaction(async (tx) => {
        const existing = await tx.orm.public.User.where({ email }).first();
        if (existing) throw new ConflictError("A user with this email already exists");

        const user = await tx.orm.public.User.create({
            email,
            passwordHash,
            fullName: input.fullName,
            phone: input.phone,
            role: input.role,
            isActive: true,
        });

        return { id: user.id, email, temporaryPassword: password };
    });
}

export async function updateUser(userId: string, input: UpdateUserInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");
    const { email, ...rest } = input;

    await db.transaction(async (tx) => {
        const user = await tx.orm.public.User.where({ id: userId }).first();
        if (!user) throw new NotFoundError("User not found");

        if (input.role !== undefined && input.role !== user.role) {
            if (userId === session.userId) throw new ConflictError("You cannot change your own role");

            // only warehouse managers and inventory staff have warehouse assignments, so moving to any other role clears them
            if (!hasAssignments(input.role)) {
                await tx.orm.public.WarehouseUser.where({ userId }).deleteAll();
            }
        }

        const newEmail = email?.toLowerCase();
        if (newEmail) {
            const taken = await tx.orm.public.User.where({ email: newEmail }).first();
            if (taken && taken.id !== userId) throw new ConflictError("A user with this email already exists");
        }

        await tx.orm.public.User.where({ id: userId }).update({
            ...rest,
            ...(newEmail !== undefined && { email: newEmail }),
        });
    });
}

export async function setUserActive(userId: string, active: boolean, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const user = await tx.orm.public.User.where({ id: userId }).first();
        if (!user) throw new NotFoundError("User not found");

        if (!active && userId === session.userId) throw new ConflictError("You cannot deactivate your own account");

        await tx.orm.public.User.where({ id: userId }).update({ isActive: active });
    });
}

// if a user forgets their password an admin can reset it (autogenerates a new password)
export async function resetUserPassword(userId: string, session: Session) {
    assertRole(session, "ADMIN");

    const user = await db.orm.public.User.where({ id: userId }).first();
    if (!user) throw new NotFoundError("User not found");

    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    await db.orm.public.User.where({ id: userId }).update({ passwordHash });

    return { temporaryPassword: password };
}

// #endregion WRITE OPERATIONS