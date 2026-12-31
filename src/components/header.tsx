"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/types";
import s from "./header.module.css";

/**
 * Site header, used on both "/" and "/app": a full-width bar aligned to the
 * page grid. Below 1040px the links and preferences move into a menu sheet, so
 * no control is ever pushed off-screen.
 *
 * Section links are written as "/#anchor" so they resolve from /app too. On
 * "/" itself <AnchorScroll> turns them into a scroll.
 */

type HeaderProps = {
  /** Omit both on marketing pages: hides the provider button, shows the CTA. */
  onOpenSettings?: () => void;
  providerReady?: boolean;
};

type HeaderCopy = {
  method: string;
  anatomy: string;
  faq: string;
  cta: string;
  openMenu: string;
  closeMenu: string;
  toDark: string;
  toLight: string;
  theme: string;
  light: string;
  dark: string;
};

const COPY: Record<Locale, HeaderCopy> = {
  en: {
    method: "How it works",
    anatomy: "Inside a report",
    faq: "FAQ",
    cta: "Run a premortem",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
  },
  id: {
    method: "Cara kerja",
    anatomy: "Isi laporan",
    faq: "Tanya jawab",
    cta: "Mulai analisis",
    openMenu: "Buka menu",
    closeMenu: "Tutup menu",
    toDark: "Ganti ke mode gelap",
    toLight: "Ganti ke mode terang",
    theme: "Tema",
    light: "Terang",
    dark: "Gelap",
  },
};

const SECTIONS = ["method", "anatomy", "faq"] as const;
const EASE = [0.22, 0.9, 0.24, 1] as const;

/** Which linked section sits mid-screen; null anywhere else on the page. */
function useActiveSection(enabled: boolean): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        setActive(SECTIONS.find((id) => visible.has(id)) ?? null);
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );
    for (const id of SECTIONS) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [enabled]);

  return enabled ? active : null;
}

export function Header({ onOpenSettings, providerReady }: HeaderProps) {
  const { locale, setLocale, t } = useLanguage();
  const { mode, setMode, toggle } = useTheme();
  const pathname = usePathname();
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll();
  const c = COPY[locale] ?? COPY.en;

  const onLanding = pathname === "/";
  const section = useActiveSection(onLanding);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const links = [
    { id: "home", href: "/", label: t.nav.home },
    { id: "method", href: "/#method", label: c.method },
    { id: "anatomy", href: "/#anatomy", label: c.anatomy },
    { id: "faq", href: "/#faq", label: c.faq },
    { id: "app", href: "/app", label: t.nav.app },
  ];
  const activeId = onLanding ? (section ?? "home") : "app";
  const currentFor = (id: string) =>
    id !== activeId
      ? undefined
      : id === "home" || id === "app"
        ? ("page" as const)
        : ("location" as const);

  // While the sheet is open: lock the page behind it, keep Tab inside, close
  // on Escape, and close if the window grows into the desktop layout.
  useEffect(() => {
    if (!menuOpen) return;
    const menuBtn = menuBtnRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuBtn?.focus();
        return;
      }
      if (e.key !== "Tab" || !menuBtn) return;
      const items = [
        menuBtn,
        ...(sheetRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []),
      ];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = at < 0 ? 0 : at + (e.shiftKey ? -1 : 1);
      e.preventDefault();
      items[(next + items.length) % items.length].focus();
    };
    const wide = window.matchMedia("(min-width: 1040px)");
    const onWide = () => wide.matches && setMenuOpen(false);

    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [menuOpen]);

  const providerLabel = providerReady
    ? t.nav.providerReady
    : t.nav.providerNotSet;

  return (
    <>
      <header className={s.bar} data-open={menuOpen}>
        <div className={`wrap ${s.inner}`}>
          <Link className={s.brand} href="/" aria-label="BreakItFirst">
            <BrandMark />
            <span className={s.brandName}>{t.brand}</span>
          </Link>

          <nav className={s.links} aria-label="Primary">
            {links.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                className={s.link}
                aria-current={currentFor(l.id)}
              >
                {l.label}
                {l.id === activeId ? (
                  <motion.span
                    className={s.marker}
                    layoutId="nav-marker"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 38 }
                    }
                  />
                ) : null}
              </Link>
            ))}
          </nav>

          <div className={s.actions}>
            <div className={s.desktopOnly}>
              <LanguageToggle
                locale={locale}
                onChange={setLocale}
                label={t.nav.language}
              />
            </div>

            <button
              type="button"
              className={s.iconBtn}
              onClick={toggle}
              aria-label={mode === "dark" ? c.toLight : c.toDark}
              title={mode === "dark" ? c.toLight : c.toDark}
            >
              <ThemeIcon dark={mode === "dark"} />
            </button>

            {onOpenSettings ? (
              <button
                type="button"
                className={s.provider}
                data-ready={Boolean(providerReady)}
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                aria-label={`${t.nav.provider}: ${providerLabel}`}
                title={providerLabel}
              >
                <SlidersIcon />
                <span className={s.providerText}>{providerLabel}</span>
                <span className={s.dot} aria-hidden="true" />
              </button>
            ) : (
              <Link className={`${s.cta} ${s.desktopOnly}`} href="/app">
                {c.cta}
              </Link>
            )}

            <button
              ref={menuBtnRef}
              type="button"
              className={`${s.iconBtn} ${s.menuBtn}`}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? c.closeMenu : c.openMenu}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span className={s.burger} aria-hidden="true" />
            </button>
          </div>
        </div>

        <motion.span
          className={s.progress}
          style={{ scaleX: scrollYProgress }}
          aria-hidden="true"
        />
      </header>

      {/* Sibling of the bar, not a child: the bar's backdrop-filter would make
          it the containing block for this fixed sheet. */}
      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            key="menu"
            id="site-menu"
            ref={sheetRef}
            className={s.sheet}
            initial={{ opacity: 0, y: reduced ? 0 : -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -10 }}
            transition={{ duration: reduced ? 0 : 0.24, ease: EASE }}
          >
            <nav className={s.sheetLinks} aria-label="Menu">
              {links.map((l) => (
                <Link
                  key={l.id}
                  href={l.href}
                  className={s.sheetLink}
                  aria-current={currentFor(l.id)}
                  onClick={() => setMenuOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
            </nav>

            <div className={s.sheetPrefs}>
              <div className={s.pref}>
                <span>{t.nav.language}</span>
                <LanguageToggle
                  locale={locale}
                  onChange={setLocale}
                  label={t.nav.language}
                />
              </div>
              <div className={s.pref}>
                <span>{c.theme}</span>
                <div className={s.segment} role="group" aria-label={c.theme}>
                  {(["light", "dark"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={s.segmentOpt}
                      aria-pressed={mode === m}
                      onClick={() => setMode(m)}
                    >
                      {c[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {onLanding ? (
              <Link
                className={`${s.cta} ${s.sheetCta}`}
                href="/app"
                onClick={() => setMenuOpen(false)}
              >
                {c.cta}
              </Link>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function BrandMark() {
  return (
    <svg
      className={s.brandMark}
      width="28"
      height="28"
      viewBox="0 0 30 30"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20.8 3.2 A13 13 0 1 0 26.8 15"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M22 4 L16.5 11.5 L20 13.5 L13 22"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Sun / moon swap, animation carried over from the previous header. */
function ThemeIcon({ dark }: { dark: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.svg
        key={dark ? "sun" : "moon"}
        width="17"
        height="17"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        initial={{ scale: 0.5, rotate: dark ? -90 : 90, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        exit={{ scale: 0.5, rotate: dark ? 90 : -90, opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        {dark ? (
          <>
            <circle cx="8" cy="8" r="3.2" />
            <path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1" />
          </>
        ) : (
          <path d="M13.5 9.4A6 6 0 0 1 6.6 2.5a6 6 0 1 0 6.9 6.9Z" />
        )}
      </motion.svg>
    </AnimatePresence>
  );
}

function SlidersIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M2 5h6.2M12.8 5H14M2 11h1.2M7.8 11H14" />
      <circle cx="10.5" cy="5" r="2" />
      <circle cx="5.5" cy="11" r="2" />
    </svg>
  );
}

function LanguageToggle({
  locale,
  onChange,
  label,
}: {
  locale: Locale;
  onChange: (l: Locale) => void;
  label: string;
}) {
  return (
    <div className={s.segment} role="group" aria-label={label}>
      {(["en", "id"] as const).map((code) => (
        <button
          key={code}
          type="button"
          className={s.segmentOpt}
          aria-pressed={locale === code}
          aria-label={code === "en" ? "English" : "Bahasa Indonesia"}
          onClick={() => onChange(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
