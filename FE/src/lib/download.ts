import { toast } from "sonner";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/utils";

/** Download an export (xlsx / csv / pdf) from any list or report endpoint, sending the JWT. */
export async function downloadExport(path: string, params: Record<string, unknown>, fmt: "xlsx" | "csv" | "pdf") {
  try {
    const res = await api.get(path, { params: { ...params, export: fmt }, responseType: "blob" });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${path.replace(/\//g, "-").replace(/^-|-$/g, "") || "export"}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    const err = e as { response?: { data?: Blob } };
    let msg = errorMessage(e);
    try {
      if (err.response?.data instanceof Blob) msg = JSON.parse(await err.response.data.text()).message ?? msg;
    } catch {
      /* keep message */
    }
    toast.error(msg);
  }
}
