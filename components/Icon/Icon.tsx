import type { SVGProps } from "react";

type Lib = "fa" | "lucide";

const LIB_ATTRS: Record<Lib, SVGProps<SVGSVGElement>> = {
  fa: {
    stroke: "currentColor",
    fill: "currentColor",
    strokeWidth: "0",
    height: "1em",
    width: "1em",
  },
  lucide: {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  },
};

export type IconProps = SVGProps<SVGSVGElement> & {
  name: string;
  lib: Lib;
  size?: number | string;
  lucideClass?: string;
};

const Icon = ({
  name,
  lib,
  size,
  lucideClass,
  className,
  ...rest
}: IconProps) => {
  const lucideSize =
    lib === "lucide" ? { width: size ?? 24, height: size ?? 24 } : {};
  const cls =
    lib === "lucide"
      ? [lucideClass, className].filter(Boolean).join(" ")
      : className;
  const hidden =
    lib === "lucide" &&
    rest["aria-hidden"] === undefined &&
    rest["aria-label"] === undefined &&
    rest["aria-labelledby"] === undefined &&
    rest.role === undefined
      ? { "aria-hidden": true }
      : {};
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      {...LIB_ATTRS[lib]}
      {...lucideSize}
      className={cls}
      {...hidden}
      {...rest}
    >
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
};

export default Icon;
