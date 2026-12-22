import { AreaPage, areaMetadata } from "@/components/AreaPage";
import { AREAS } from "@/lib/areas";

export const metadata = areaMetadata("samahur-bazar");
export default function Page() {
  return <AreaPage area={AREAS.find((a) => a.slug === "samahur-bazar")!} />;
}
