"use client"

import { Button as Primitive, type ButtonProps } from "@ui-sdk/react/button"

export const buttonClass = "rounded bg-gray-900 px-3 py-1 text-white data-[pending]:opacity-60"

/** UI SDK's Button with the app's look (a `className` replaces it): it stays pending while an async `onClick` runs. */
export const Button = ({ className, ...props }: ButtonProps) => (
  <Primitive {...props} className={className ?? buttonClass} />
)
