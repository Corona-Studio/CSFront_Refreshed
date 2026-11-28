import StructuredData from "@/components/StructuredData";
import Page from "@/features/LauncherX/LxHome";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/lx");
export default function RoutePage() {
    return (
        <>
            <StructuredData path="/lx" />
            <Page />
        </>
    );
}
