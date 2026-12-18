import { Check, ChevronDown, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MENU_MAX_HEIGHT = 300;
const MENU_GAP = 6;

/**
 * A dropdown that lets the person tick SEVERAL options (checkbox rows); whatever is
 * ticked shows as removable chips inside the control.
 *
 * Used for the Accessories field on the Vehicle Notes Add / Edit form and its filter
 * bar (backed by the managed "accessory" list, see models/VehicleLookupOption.js).
 *
 * Props
 *  - `values` / `onChange(nextValues)`  the ticked values (array of strings), controlled by the parent.
 *  - `options`                          every choice, in display order.
 *  - `canAddNew` + `onAddOption(text)`  shows an "add new" box at the bottom of the menu. The handler
 *                                       saves the value (database) and resolves to the stored text
 *                                       (or throws / rejects to show its message under the box). The
 *                                       new value is ticked straight away.
 *  - `onDeleteOption(value)`            when given, every option gets a delete button; the parent
 *                                       confirms and deletes (same pattern as EditableSelect).
 *  - `maxSelected`                      stop ticking beyond this many (default: no limit).
 *  - `compactChips`                     show at most this many chips, then "+N" (used by the filter bar).
 *
 * A ticked value that is no longer in `options` (e.g. the accessory was deleted from the list
 * after a vehicle got it) is still shown, ticked, at the top of the menu so it can be un-ticked.
 */
export default function MultiSelectDropdown({
  label,
  values = [],
  onChange,
  options,
  loading = false,
  disabled = false,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "Nothing here yet",
  canAddNew = false,
  onAddOption,
  addPlaceholder = "Add new…",
  addMaxLength = 60,
  transformNew,
  onDeleteOption,
  maxSelected,
  compactChips,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [query, setQuery] = useState("");
  const [newText, setNewText] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const fieldId = useId();

  const list = options || [];
  const hasDelete = typeof onDeleteOption === "function";
  const selected = Array.isArray(values) ? values : [];
  const selectedKeys = useMemo(() => new Set(selected.map((v) => v.toLowerCase())), [selected]);
  const orphans = selected.filter((v) => !list.some((o) => o.toLowerCase() === v.toLowerCase()));
  const atLimit = typeof maxSelected === "number" && selected.length >= maxSelected;

  const needle = query.trim().toLowerCase();
  const shownOptions = needle ? list.filter((o) => o.toLowerCase().includes(needle)) : list;
  const shownOrphans = needle ? orphans.filter((o) => o.toLowerCase().includes(needle)) : orphans;

  const menuVisible = open && !disabled && !loading && Boolean(pos);

  const measure = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    return {
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(160, Math.min(MENU_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow)),
      ...(openUp ? { bottom: window.innerHeight - rect.top + MENU_GAP } : { top: rect.bottom + MENU_GAP }),
    };
  };

  const openMenu = () => {
    if (disabled || loading) return;
    setPos(measure());
    setOpen(true);
  };
  const closeMenu = () => {
    setOpen(false);
    setQuery("");
    setAddError("");
  };

  // Chips wrapping onto another line makes the control taller: keep the menu glued to it.
  useLayoutEffect(() => {
    if (open) setPos(measure());
  }, [open, selected.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on outside click, Escape, resize, or a scroll anywhere except inside the menu.
  useEffect(() => {
    if (!menuVisible) return undefined;
    const onPointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      closeMenu();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = (e) => {
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      closeMenu();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [menuVisible]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (value) => {
    const key = value.toLowerCase();
    if (selectedKeys.has(key)) {
      onChange(selected.filter((v) => v.toLowerCase() !== key));
    } else if (!atLimit) {
      onChange([...selected, value]);
    }
  };

  const removeChip = (value) => onChange(selected.filter((v) => v !== value));

  const submitNew = async () => {
    const text = (transformNew ? transformNew(newText) : newText).trim();
    if (!text || adding || !onAddOption) return;
    setAdding(true);
    setAddError("");
    try {
      const stored = (await onAddOption(text)) || text;
      if (!selectedKeys.has(stored.toLowerCase()) && !atLimit) onChange([...selected, stored]);
      setNewText("");
      setQuery("");
    } catch (err) {
      setAddError(err?.response?.data?.message || err?.message || "Couldn't add that. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  const onTriggerKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openMenu();
    } else if (e.key === "Backspace" && selected.length && !open) {
      removeChip(selected[selected.length - 1]);
    }
  };

  const onMenuKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(menuRef.current?.querySelectorAll("[data-ms-nav]") || []);
    if (!items.length) return;
    e.preventDefault();
    const current = items.indexOf(document.activeElement);
    const next = e.key === "ArrowDown" ? Math.min(current + 1, items.length - 1) : Math.max(current - 1, 0);
    items[next]?.focus();
  };

  const chipValues = compactChips && selected.length > compactChips ? selected.slice(0, compactChips) : selected;
  const hiddenCount = selected.length - chipValues.length;

  const renderRow = (option, { orphan = false } = {}) => {
    const checked = selectedKeys.has(option.toLowerCase());
    const blocked = !checked && atLimit;
    return (
      <div key={`${orphan ? "o" : "l"}:${option}`} className={`ds-option ms-option${checked ? " is-selected" : ""}`}>
        <label className={`ms-option-main${blocked ? " is-blocked" : ""}`}>
          <input
            type="checkbox"
            data-ms-nav
            checked={checked}
            disabled={blocked}
            onChange={() => toggle(option)}
          />
          <span className="ms-check-box" aria-hidden="true">{checked && <Check size={11} strokeWidth={3.5} />}</span>
          <span className="ms-option-text" title={option}>{option}</span>
        </label>
        {hasDelete && !orphan && (
          <button
            type="button"
            className="ds-option-delete"
            onClick={() => { closeMenu(); onDeleteOption(option); }}
            title={`Delete ${option}`}
            aria-label={`Delete ${option}`}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className={`field ms-field ${className}`.trim()}>
      <label id={`${fieldId}-label`} htmlFor={fieldId}>{label}</label>
      <div
        id={fieldId}
        ref={triggerRef}
        className={`ms-trigger${open ? " is-open" : ""}${disabled ? " is-disabled" : ""}`}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={menuVisible}
        aria-labelledby={`${fieldId}-label`}
        aria-disabled={disabled || undefined}
        onClick={(e) => {
          if (e.target.closest(".ms-chip-remove")) return;
          if (open) closeMenu();
          else openMenu();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <div className="ms-chips">
          {loading && <span className="ms-placeholder"><Loader2 size={13} className="save-spin" /> Loading…</span>}
          {!loading && selected.length === 0 && <span className="ms-placeholder">{placeholder}</span>}
          {chipValues.map((v) => (
            <span key={v} className="ms-chip" title={v}>
              <span className="ms-chip-text">{v}</span>
              {!disabled && (
                <button
                  type="button"
                  className="ms-chip-remove"
                  onClick={(e) => { e.stopPropagation(); removeChip(v); }}
                  aria-label={`Remove ${v}`}
                  title={`Remove ${v}`}
                >
                  <X size={11} strokeWidth={3} />
                </button>
              )}
            </span>
          ))}
          {hiddenCount > 0 && <span className="ms-chip ms-chip-more">+{hiddenCount}</span>}
        </div>
        <ChevronDown size={16} className="ms-chevron" />
      </div>

      {menuVisible &&
        createPortal(
          <div ref={menuRef} className="ds-menu ms-menu" role="listbox" aria-multiselectable="true" aria-label={label} style={pos} onKeyDown={onMenuKeyDown}>
            {(list.length > 6 || query) && (
              <div className="ms-search">
                <Search size={13} aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  autoComplete="off"
                />
              </div>
            )}

            <div className="ms-options">
              {shownOrphans.map((o) => renderRow(o, { orphan: true }))}
              {shownOptions.map((o) => renderRow(o))}
              {shownOptions.length === 0 && shownOrphans.length === 0 && (
                <div className="ds-empty">{needle ? "No matches" : emptyText}</div>
              )}
            </div>

            {atLimit && <div className="ms-limit">Maximum of {maxSelected} selected.</div>}

            {canAddNew && onAddOption && (
              <div className="ds-menu-footer ms-add">
                <div className="ms-add-row">
                  <input
                    type="text"
                    value={newText}
                    maxLength={addMaxLength}
                    placeholder={addPlaceholder}
                    aria-label={addPlaceholder}
                    autoComplete="off"
                    onChange={(e) => { setNewText(transformNew ? transformNew(e.target.value) : e.target.value); setAddError(""); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.preventDefault(); submitNew(); }
                    }}
                  />
                  <button
                    type="button"
                    className="ms-add-btn"
                    onClick={submitNew}
                    disabled={!newText.trim() || adding}
                  >
                    {adding ? <Loader2 size={13} className="save-spin" /> : <Plus size={13} />} Add
                  </button>
                </div>
                {addError && <p className="ms-add-error" role="alert">{addError}</p>}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
