"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";

import styles from "@/components/AuthAsciiScene.module.css";

const AuthAsciiFluid = dynamic(() => import("@/components/AuthAsciiFluid"), { ssr: false });
const AuthAsciiKnot = dynamic(() => import("@/components/AuthAsciiKnot"), { ssr: false });
const KineticAsciiBackground = dynamic(() => import("@/components/KineticAsciiBackground"), { ssr: false });

export default function AuthAsciiScene() {
    const pathname = usePathname();
    const register = pathname.startsWith("/auth/register");
    const login = pathname === "/auth/login";
    const { t } = useTranslation();

    return (
        <aside className={styles.scene}>
            <div className={styles.header}>
                <p className={styles.code}>{register ? "CS—003 / CREATE ACCOUNT" : "CS—002 / ACCOUNT ACCESS"}</p>
                <span className={styles.status}>
                    {register ? "FLUID STUDY / B" : login ? "SEED STUDY / A" : "FORM STUDY / A"}
                </span>
            </div>
            <div className={styles.drawing}>
                {register ? <AuthAsciiFluid /> : login ? <KineticAsciiBackground variant="login" /> : <AuthAsciiKnot />}
                {!register && (
                    <span className={styles.drawingNote}>{login ? "01 / DANDELION FIELD" : "01 / CONNECTED FORM"}</span>
                )}
            </div>
            <div className={styles.copy}>
                <h2>
                    {register ? (
                        <>
                            MAKE
                            <br />
                            YOUR MARK<span>.</span>
                        </>
                    ) : (
                        <>
                            WELCOME
                            <br />
                            BACK<span>.</span>
                        </>
                    )}
                </h2>
                <p>{t(register ? "authScene.registerDescription" : "authScene.loginDescription")}</p>
            </div>
            <div className={styles.footer}>
                <span>CORONA STUDIO · PLAY / BUILD / CONNECT</span>
                {!register && <span>{login ? "MOVE TO SCATTER / ASCII" : "MOVE TO ROTATE / ASCII"}</span>}
            </div>
        </aside>
    );
}
