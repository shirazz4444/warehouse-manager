import { ROLES } from "@/lib/roleLabels";
import { requireApiRole } from "@/services/authService";

export type IdContext = { params: Promise<{ id: string }> };
export type TokenContext = { params: Promise<{ token: string }> }; // NOTE: public routes were cut from this project, so this goes unused
export type WarehouseUserContext = { params: Promise<{ id: string; userId: string }> };

// every route that needs a login uses this: it only checks that someone is logged in (401 otherwise),
// and each service then checks whether that user's role is allowed to do the thing (403 otherwise)
export const requireSession = () => requireApiRole(...ROLES);

// ?a=1&b=2 as an object, ready to go through a list schema
export const queryOf = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);
