import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faBullhorn,
  faChartLine,
  faCheckDouble,
  faComments,
  faFolderTree,
  faImage,
  faLayerGroup,
  faNewspaper,
  faPenToSquare,
  faPhotoFilm,
  faTags,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";

export type AdminRole = "REPORTER" | "EDITOR" | "ADMIN" | "AD_MANAGER";

export type NavigationItem = {
  key: string;
  href: string;
  icon: IconDefinition;
  roles: AdminRole[];
};

export const navigation: NavigationItem[] = [
  {
    key: "dashboard",
    href: "/",
    icon: faChartLine,
    roles: ["REPORTER", "EDITOR", "ADMIN"],
  },
  {
    key: "articles",
    href: "/articles",
    icon: faNewspaper,
    roles: ["REPORTER", "EDITOR", "ADMIN"],
  },
  {
    key: "newArticle",
    href: "/articles/new",
    icon: faPenToSquare,
    roles: ["REPORTER", "EDITOR", "ADMIN"],
  },
  {
    key: "review",
    href: "/review",
    icon: faCheckDouble,
    roles: ["EDITOR", "ADMIN"],
  },
  {
    key: "homepage",
    href: "/homepage",
    icon: faLayerGroup,
    roles: ["EDITOR", "ADMIN"],
  },
  {
    key: "headlines",
    href: "/headlines",
    icon: faBullhorn,
    roles: ["EDITOR", "ADMIN"],
  },
  {
    key: "categories",
    href: "/categories",
    icon: faFolderTree,
    roles: ["EDITOR", "ADMIN"],
  },
  {
    key: "media",
    href: "/media",
    icon: faImage,
    roles: ["REPORTER", "EDITOR", "ADMIN"],
  },
  {
    key: "galleries",
    href: "/galleries",
    icon: faPhotoFilm,
    roles: ["EDITOR", "ADMIN"],
  },
  { key: "tags", href: "/tags", icon: faTags, roles: ["EDITOR", "ADMIN"] },
  {
    key: "comments",
    href: "/comments",
    icon: faComments,
    roles: ["EDITOR", "ADMIN"],
  },
  {
    key: "ads",
    href: "/ads",
    icon: faBullhorn,
    roles: ["AD_MANAGER", "ADMIN"],
  },
  { key: "users", href: "/users", icon: faUsers, roles: ["ADMIN"] },
];

export function canAccessPath(role: string, pathname: string) {
  return navigation.some(
    (item) =>
      item.roles.includes(role as AdminRole) &&
      (pathname === item.href ||
        (item.href !== "/" && pathname.startsWith(`${item.href}/`))),
  );
}

export function homeForRole(role: string) {
  return role === "AD_MANAGER" ? "/ads" : "/";
}
