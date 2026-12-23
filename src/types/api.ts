/*
 * what a value looks like after it has been sent as JSON: every Date becomes an ISO string
 * the services return real Date objects, but the client only ever receives strings
 */
export type Serialized<T> =
    T extends Date ? string :
    T extends (infer U)[] ? Serialized<U>[] :
    T extends object ? { [K in keyof T]: Serialized<T[K]> } :
    T;

/*
 * the data the client receives from a service function, worked out from the function itself so it can never go stale
 * usage (always with `import type`, so no server code gets bundled into the client):
 *   import type { listProducts } from "@/services/productService";
 *   type ProductList = ApiData<typeof listProducts>;
 *   type ProductListItem = ProductList["items"][number];
 */
export type ApiData<F extends (...args: never[]) => Promise<unknown>> = Serialized<Awaited<ReturnType<F>>>;