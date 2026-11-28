import StructuredData from "@/components/StructuredData";
import Page from "@/features/LauncherX/LxDownload";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/lx/download");
export default function RoutePage() {
    return (
        <>
            <StructuredData path="/lx/download" />
            <Page />
        </>
    );
}
