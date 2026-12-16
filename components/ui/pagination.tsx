import * as React from "react";
import Icon from "@/components/Icon/Icon";

import { cn } from "@/lib/utils";
import { ButtonProps, buttonVariants } from "@/components/ui/button";

const Pagination = ({ className, ...props }: React.ComponentProps<"nav">) => (
  <nav
    role="navigation"
    aria-label="pagination"
    className={cn("mx-auto flex w-full justify-center px-2", className)}
    {...props}
  />
);
Pagination.displayName = "Pagination";

const PaginationContent = React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<"ul">
>(({ className, ...props }, ref) => (
  <ul
    ref={ref}
    className={cn(
      "flex flex-row items-center gap-1 sm:gap-2 flex-wrap justify-center",
      className
    )}
    {...props}
  />
));
PaginationContent.displayName = "PaginationContent";

const PaginationItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentProps<"li">
>(({ className, ...props }, ref) => (
  <li ref={ref} className={cn("", className)} {...props} />
));
PaginationItem.displayName = "PaginationItem";

type PaginationLinkProps = {
  isActive?: boolean;
} & Pick<ButtonProps, "size"> &
  React.ComponentProps<"a">;

const PaginationLink = ({
  className,
  isActive,
  size = "icon",
  ...props
}: PaginationLinkProps) => (
  <a
    aria-current={isActive ? "page" : undefined}
    className={cn(
      buttonVariants({
        variant: isActive ? "outline" : "ghost",
        size,
      }),
      isActive
        ? "!bg-pink/80 !text-white !border-0 hover:!bg-pink/70"
        : "!bg-gray-100 dark:!bg-gray-800 !text-gray-500 dark:!text-gray-500 hover:!bg-gray-200 dark:hover:!bg-gray-700 !border-0",
      "transition-all duration-200 text-base px-4 py-2 min-h-[44px]",
      className
    )}
    {...props}
  />
);
PaginationLink.displayName = "PaginationLink";

const PaginationPrevious = ({
  className,
  ...props
}: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to previous page"
    size="default"
    className={cn(
      "gap-1.5 pl-3 !bg-gray-100 dark:!bg-gray-800 !text-gray-500 dark:!text-gray-500 hover:!bg-gray-200 dark:hover:!bg-gray-700 transition-all duration-200",
      className
    )}
    {...props}
  >
    <Icon
      lib="lucide"
      name="lucide-chevron-left"
      lucideClass="lucide lucide-chevron-left"
      className="h-5 w-5"
    />
    <span className="hidden sm:inline">Previous</span>
    <span className="sm:hidden">Prev</span>
  </PaginationLink>
);
PaginationPrevious.displayName = "PaginationPrevious";

const PaginationNext = ({
  className,
  ...props
}: React.ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to next page"
    size="default"
    className={cn(
      "gap-1.5 pr-3 !bg-gray-100 dark:!bg-gray-800 !text-gray-500 dark:!text-gray-500 hover:!bg-gray-200 dark:hover:!bg-gray-700 transition-all duration-200",
      className
    )}
    {...props}
  >
    <span className="hidden sm:inline">Next</span>
    <span className="sm:hidden">Next</span>
    <Icon
      lib="lucide"
      name="lucide-chevron-right"
      lucideClass="lucide lucide-chevron-right"
      className="h-5 w-5"
    />
  </PaginationLink>
);
PaginationNext.displayName = "PaginationNext";

const PaginationEllipsis = ({
  className,
  ...props
}: React.ComponentProps<"span">) => (
  <span
    aria-hidden
    className={cn(
      "flex h-11 w-11 items-center justify-center text-gray-500",
      className
    )}
    {...props}
  >
    <Icon
      lib="lucide"
      name="lucide-more-horizontal"
      lucideClass="lucide lucide-more-horizontal"
      className="h-5 w-5"
    />
    <span className="sr-only">More pages</span>
  </span>
);
PaginationEllipsis.displayName = "PaginationEllipsis";

export {
  Pagination,
  PaginationContent,
  PaginationLink,
  PaginationItem,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
};
