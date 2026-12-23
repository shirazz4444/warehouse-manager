import { BadRequestError, handle, ok } from "@/lib/apiResponse";
import { requireSession, type IdContext } from "@/lib/routeHelpers";
import { setProductImage, removeProductImage } from "@/services/productService";

export const POST = handle(async (request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    const file = (await request.formData()).get("image");
    if (!(file instanceof File)) throw new BadRequestError("Attach an image file in the \"image\" field");
    return ok(await setProductImage(id, file, session));
});

export const DELETE = handle(async (_request, { params }: IdContext) => {
    const session = await requireSession();
    const { id } = await params;
    await removeProductImage(id, session);
    return ok(null);
});
