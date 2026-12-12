"use client"

import * as React from "react"
import { Check, ChevronDown, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export interface SearchableSelectOption {
  value: string
  label: string
}

interface SearchableSelectProps {
  items: SearchableSelectOption[]
  value: string
  onValueChange: (value: string | null) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  disabled?: boolean
  icon?: React.ReactNode
  triggerClassName?: string
  contentClassName?: string
}

export function SearchableSelect({
  items,
  value,
  onValueChange,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  emptyText = "No matching options",
  disabled = false,
  icon,
  triggerClassName,
  contentClassName,
}: SearchableSelectProps) {
  const [search, setSearch] = React.useState("")
  const [open, setOpen] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  const selectedItem = React.useMemo(
    () => items.find((item) => item.value === value),
    [items, value],
  )

  const filtered = React.useMemo(() => {
    const term = search.toLowerCase().trim()
    if (!term) return items
    return items.filter((item) => item.label.toLowerCase().includes(term))
  }, [items, search])

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      setActiveIndex(0)
      requestAnimationFrame(() => {
        searchInputRef.current?.focus()
      })
    } else {
      setSearch("")
      setActiveIndex(0)
    }
  }

  const handleSelect = (nextValue: string) => {
    onValueChange(nextValue)
    setOpen(false)
    setSearch("")
    setActiveIndex(0)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              "flex h-10 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 dark:bg-input/30 dark:hover:bg-input/50",
              triggerClassName,
            )}
          />
        }
      >
        <span className="inline-flex min-w-0 flex-1 items-center gap-2">
          {icon}
          <span
            className={cn(
              "truncate text-left",
              !selectedItem && "text-muted-foreground",
            )}
          >
            {selectedItem ? selectedItem.label : placeholder}
          </span>
        </span>
        <ChevronDown className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className={cn(
          "w-(--anchor-width) min-w-48 gap-0 overflow-hidden p-0",
          contentClassName,
        )}
      >
        <div className="border-b border-border bg-popover p-1.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault()
                  setActiveIndex((prev) =>
                    filtered.length > 0 ? (prev + 1) % filtered.length : 0,
                  )
                } else if (e.key === "ArrowUp") {
                  e.preventDefault()
                  setActiveIndex((prev) =>
                    filtered.length > 0
                      ? (prev - 1 + filtered.length) % filtered.length
                      : 0,
                  )
                } else if (e.key === "Enter" && filtered.length > 0) {
                  e.preventDefault()
                  const picked = filtered[activeIndex] ?? filtered[0]
                  if (picked) handleSelect(picked.value)
                }
              }}
              placeholder={searchPlaceholder}
              className="h-7.5 w-full bg-muted/60 pr-7 pl-8 text-xs"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("")
                  setActiveIndex(0)
                  searchInputRef.current?.focus()
                }}
                aria-label="Clear search"
                className="absolute right-1.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="max-h-60 overflow-y-auto p-1" role="listbox">
          {filtered.length === 0 ? (
            <div className="px-2 py-4 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = item.value === value
              const isHighlighted = idx === activeIndex
              return (
                <button
                  key={item.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item.value)}
                  className={cn(
                    "relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-md py-1.5 pr-2 pl-2 text-left text-sm transition-colors outline-none select-none",
                    isHighlighted
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent/70 hover:text-accent-foreground",
                    isSelected && "font-medium",
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {isSelected ? (
                    <Check className="size-4 shrink-0 text-primary" />
                  ) : null}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
