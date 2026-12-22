import { AreaPage, areaMetadata } from "@/components/AreaPage";
import { AREAS } from "@/lib/areas";

export const metadata = areaMetadata("tamkuhi-road");
export default function Page() {
  return <AreaPage area={AREAS.find((a) => a.slug === "tamkuhi-road")!} />;
}
