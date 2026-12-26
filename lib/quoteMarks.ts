import { Children, isValidElement, type ReactNode } from "react";

/**
 * True when a quote already has double quotation marks typed in its text.
 *
 * The typography plugin puts marks around every blockquote. Where the author
 * typed their own, the pair showed doubled, and the closing one landed after
 * any name on the same line ("..." - Peter Thiel). Such a quote keeps only
 * the typed marks; one with none typed still gets the automatic pair.
 */
export function hasTypedQuoteMarks(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (typeof child === "string") return /["“”]/.test(child);
    return (
      isValidElement<{ children?: ReactNode }>(child) &&
      hasTypedQuoteMarks(child.props.children)
    );
  });
}
