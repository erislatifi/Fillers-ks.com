"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mark } from "./Logo";
import { NavGroupLinks } from "./NavGroupLinks";

/**
 * Pinned links above the collection groups (Dashboard, alerts, live site), plus links that
 * are placed inside their sidebar group (Agjentët, Administrimi) via NavGroupLinks.
 */
export function NavTopLinks({
  pending,
  newMessages,
  showCommissions,
  showImport = false,
}: {
  pending: number;
  newMessages: number;
  showCommissions: boolean;
  /** Admins only: the WordPress catalog import. */
  showImport?: boolean;
}) {
  const pathname = usePathname();
  const onDashboard = pathname === "/admin" || pathname === "/admin/";

  return (
    <div className="fk-nav-top">
      <Link href="/admin" className="fk-nav-brand" aria-label="Fillers Kosovo — paneli">
        <Mark size={26} id="fk-mark-grad-nav" />
        <span>
          Fillers <small>Kosovo</small>
        </span>
      </Link>

      <Link
        href="/admin"
        id="nav-dashboard"
        className={`nav__link${onDashboard ? " nav__link--selected" : ""}`}
      >
        <span className="nav__link-label">Paneli</span>
      </Link>

      {pending > 0 && (
        <Link
          href="/admin/collections/orders?where[status][equals]=pending"
          className="fk-nav-alert"
        >
          <span className="fk-nav-alert__count">{pending}</span>
          <span>{pending === 1 ? "porosi pret konfirmim" : "porosi presin konfirmim"}</span>
        </Link>
      )}

      {newMessages > 0 && (
        <Link href="/admin/collections/contact-messages?where[status][equals]=new" className="fk-nav-alert">
          <span className="fk-nav-alert__count">{newMessages}</span>
          <span>{newMessages === 1 ? "mesazh i ri" : "mesazhe të reja"}</span>
        </Link>
      )}

      {/* Agent pages live in the "Agjentët" group, next to Vizitat / Lokacionet / Pagesat. */}
      {showCommissions && (
        <NavGroupLinks group="Agjentët">
          <Link
            href="/admin/komisionet"
            id="nav-fk-commissions"
            className={`nav__link${pathname?.startsWith("/admin/komisionet") ? " nav__link--selected" : ""}`}
          >
            <span className="nav__link-label">Raporti i komisioneve</span>
          </Link>
          <a href="/agjent" target="_blank" rel="noreferrer" id="nav-fk-tablet" className="nav__link">
            <span className="nav__link-label">Aplikacioni i tabletit ↗</span>
          </a>
        </NavGroupLinks>
      )}

      {showImport && (
        <NavGroupLinks group="Katalogu">
          <Link
            href="/admin/fotot-nordic"
            id="nav-fk-nordic"
            className={`nav__link${pathname?.startsWith("/admin/fotot-nordic") ? " nav__link--selected" : ""}`}
          >
            <span className="nav__link-label">Fotot nga Nordic MS</span>
          </Link>
        </NavGroupLinks>
      )}

      {showImport && (
        <NavGroupLinks group="Administrimi">
          <Link
            href="/admin/importo"
            id="nav-fk-import"
            className={`nav__link${pathname?.startsWith("/admin/importo") ? " nav__link--selected" : ""}`}
          >
            <span className="nav__link-label">Importo nga WordPress</span>
          </Link>
        </NavGroupLinks>
      )}

      <a href="/" target="_blank" rel="noreferrer" id="nav-view-site" className="nav__link">
        <span className="nav__link-label">Shiko faqen live</span>
      </a>
    </div>
  );
}
