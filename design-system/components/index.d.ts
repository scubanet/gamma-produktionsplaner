import type { ReactNode } from 'react';

export type IconName = 'search' | 'print' | 'plus' | 'edit' | 'close' | 'mic' | 'sort-up' | 'sort-down';
export interface IconProps { name: IconName; }
export interface SkeletonProps { variant?: 'text' | 'zahl' | 'zeile' | 'karte'; rows?: number; label?: string; }
export interface EtikettProps { kopf: ReactNode; zaehler?: ReactNode; titel: ReactNode; marke?: string; unterzeile?: ReactNode; felder: { label: string; wert: ReactNode }[]; datumLabel: string; datum: ReactNode; code: ReactNode; label?: string; }
export interface ScanFlaecheProps { tone?: 'neutral' | 'ok' | 'warn' | 'fehler'; label?: string; kopf?: ReactNode; titel?: ReactNode; text?: ReactNode; hinweise?: ReactNode[]; actions?: ReactNode; children?: ReactNode; }
export interface DruckkopfProps { brandSrc?: string; brandMono?: boolean; product?: string | null; gedruckt?: string; von?: string; }
export interface QrBildProps { matrix: boolean[][]; label?: string; size?: 'md' | 'lg'; }
export interface MeldezeileProps { tone?: 'status' | 'fehler'; actionLabel?: string; onAction?: () => void; onClose?: () => void; children?: ReactNode; }
export interface EmptyStateProps { title: ReactNode; text?: ReactNode; actionLabel?: string; icon?: IconName; href?: string; onAction?: () => void; }
export interface UserMenuProps { name?: string; email?: string; signOutLabel?: string; onSignOut: () => void; }
export interface ButtonProps { variant?: 'primary' | 'secondary' | 'dashed'; icon?: IconName; href?: string; ariaLabel?: string; type?: 'button' | 'submit'; disabled?: boolean; onClick?: () => void; /** Ohne Text nur das Icon; dann ist ariaLabel Pflicht. */ children?: ReactNode; }
export interface CardProps { title?: ReactNode; meta?: ReactNode; actions?: ReactNode; tone?: 'default' | 'panel'; children?: ReactNode; }
/** status: färbt Zahl und Strich, wenn die Kennzahl Handlung verlangt (z.B. abgelaufen). */
export interface KpiTileProps { status?: 'ok' | 'info' | 'warn' | 'critical'; label: ReactNode; value: ReactNode; detail?: ReactNode; tone?: 'default' | 'panel'; }
export interface StatusPillProps { status?: 'ok' | 'info' | 'warn' | 'critical' | 'neutral' | 'dringend'; children: ReactNode; }
export interface LocationTagProps { location?: 'zentral' | 'vorort' | 'logistik'; children?: ReactNode; }
export interface SegmentedControlProps { label: string; options: { value: string; label: ReactNode }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; }
export interface TextFieldProps { label: ReactNode; id?: string; type?: 'text' | 'email' | 'search' | 'tel' | 'date'; name?: string; autoComplete?: string; required?: boolean; invalid?: boolean; value?: string; defaultValue?: string; placeholder?: string; hint?: ReactNode; numeric?: boolean; code?: boolean; multiline?: boolean; rows?: number; onChange?: (e: unknown) => void; }
export interface SelectProps { label: ReactNode; id?: string; name?: string; options: { value: string; label: string }[]; value?: string; defaultValue?: string; hint?: ReactNode; onChange?: (value: string) => void; }
export interface DialogProps { open: boolean; title: ReactNode; meta?: ReactNode; id?: string; actions?: ReactNode; onClose?: () => void; onCancel?: (e: { preventDefault: () => void }) => void; children?: ReactNode; }
export interface FieldsetProps { legend: ReactNode; hint?: ReactNode; children?: ReactNode; }
export interface ItemListItem { id: string; label: ReactNode; sub?: ReactNode; }
export interface ItemListProps { label: string; groups: { title?: ReactNode; items: ItemListItem[] }[]; value?: string; onSelect?: (id: string) => void; }
export interface ChipProps { kind?: 'neutral' | 'temp' | 'aktiv' | 'unbeaufsichtigt' | 'haccp' | 'tk' | 'kuehl' | 'trocken'; children: ReactNode; }
export interface RecipeIngredient { id: string; name: ReactNode; amount: ReactNode; pct?: ReactNode; note?: ReactNode; base?: boolean; assumed?: boolean; }
export interface RecipeStep { id: string; text: ReactNode; assumed?: boolean; chips?: ReactNode[]; }
export interface RecipeGroupsProps { groups: { id?: string; title?: ReactNode; ingredients: RecipeIngredient[]; steps: RecipeStep[] }[]; pctLabel?: string; }
export interface CheckboxProps { label: ReactNode; checked?: boolean; defaultChecked?: boolean; onChange?: (e: unknown) => void; }
export interface DataTableColumn { key: string; label: ReactNode; numeric?: boolean; printHidden?: boolean; sortable?: boolean; detail?: boolean; subDetail?: boolean; subKey?: string; render?: (row: Record<string, unknown>) => ReactNode; }
export interface DataTableProps { columns: DataTableColumn[]; rows: Record<string, unknown>[]; sort?: { key: string; dir: 'auf' | 'ab' }; onSort?: (key: string) => void; loading?: boolean; empty?: ReactNode; isSelected?: (row: Record<string, unknown>) => boolean; rowHref?: (row: Record<string, unknown>) => string | null | undefined; }
export interface TimelineBar { label: string; from: number; to: number; location?: 'zentral' | 'vorort' | 'logistik'; }
export interface TimelineProps { start: number; end: number; step?: number; marker?: number; lanes: { name: string; bars: TimelineBar[] }[]; }
export interface SideNavItem { label: string; href?: string; current?: boolean; disabled?: boolean; }
export interface SideNavProps { product?: string; company?: string; items: SideNavItem[]; }
/** farbe: Farbe des Bereichs (Tokens bereich-*), nur in der TopNav. */
export type BereichFarbe = 'heute' | 'anlaesse' | 'planung' | 'rezepte' | 'verwaltung';
export interface NavLink { label: string; href: string; current?: boolean; farbe?: BereichFarbe; }
export interface BrandProps { size?: 'sm' | 'lg'; src?: string; mono?: boolean; href?: string; company?: string; product?: string | null; }
export interface TopNavProps { company?: string; brandSrc?: string; brandMono?: boolean; items: NavLink[]; actions?: ReactNode; }
export interface TabsProps { label: string; items: NavLink[]; tone?: 'default' | 'sunken'; }
export interface DetailPanelProps { title: ReactNode; itemKey?: string; meta?: ReactNode; label?: string; actions?: ReactNode; onClose?: () => void; children?: ReactNode; }
/** tone: ok = gelungen, info = zur Kenntnis, warn = bitte prüfen, critical = Fehler. Vorgabe: critical bei role="alert", sonst warn. */
export interface NoticeProps { tone?: 'ok' | 'info' | 'warn' | 'critical'; title?: ReactNode; detail?: string; role?: 'alert' | 'status'; items?: ReactNode[]; children?: ReactNode; }

export declare const Button: (p: ButtonProps) => JSX.Element;
export declare const Card: (p: CardProps) => JSX.Element;
export declare const KpiTile: (p: KpiTileProps) => JSX.Element;
export declare const StatusPill: (p: StatusPillProps) => JSX.Element;
export declare const LocationTag: (p: LocationTagProps) => JSX.Element;
export declare const SegmentedControl: (p: SegmentedControlProps) => JSX.Element;
export declare const TextField: (p: TextFieldProps) => JSX.Element;
export declare const Checkbox: (p: CheckboxProps) => JSX.Element;
export declare const DataTable: (p: DataTableProps) => JSX.Element;
export declare const Timeline: (p: TimelineProps) => JSX.Element;
export declare const SideNav: (p: SideNavProps) => JSX.Element;
export declare const Notice: (p: NoticeProps) => JSX.Element;
export declare const Select: (p: SelectProps) => JSX.Element;
export declare const Dialog: (p: DialogProps) => JSX.Element;
export declare const Fieldset: (p: FieldsetProps) => JSX.Element;
export declare const ItemList: (p: ItemListProps) => JSX.Element;
export declare const Chip: (p: ChipProps) => JSX.Element;
export declare const RecipeGroups: (p: RecipeGroupsProps) => JSX.Element;
export declare const TopNav: (p: TopNavProps) => JSX.Element;
export declare const Tabs: (p: TabsProps) => JSX.Element | null;
export declare const DetailPanel: (p: DetailPanelProps) => JSX.Element;
export declare const Brand: (p: BrandProps) => JSX.Element;
export declare const Icon: (p: IconProps) => JSX.Element;
export declare const UserMenu: (p: UserMenuProps) => JSX.Element;
export declare const Skeleton: (p: SkeletonProps) => JSX.Element;
export declare const EmptyState: (p: EmptyStateProps) => JSX.Element;
export declare const Meldezeile: (p: MeldezeileProps) => JSX.Element;
export declare const Etikett: (p: EtikettProps) => JSX.Element;
export declare const ScanFlaeche: (p: ScanFlaecheProps) => JSX.Element;
export declare const QrBild: (p: QrBildProps) => JSX.Element;
export declare const Druckkopf: (p: DruckkopfProps) => JSX.Element;
export interface SchnellsucheTreffer { key: string; title: ReactNode; meta?: ReactNode; href: string; }
export interface SchnellsucheGruppe { label: string; items: SchnellsucheTreffer[]; }
export interface SchnellsucheProps { open: boolean; query: string; onQueryChange: (v: string) => void; groups: SchnellsucheGruppe[]; loading?: boolean; label?: string; placeholder?: string; hint?: ReactNode; emptyText?: ReactNode; mic?: { active: boolean; onToggle: () => void }; note?: ReactNode; onSelect?: (item: SchnellsucheTreffer, e: { metaKey: boolean; ctrlKey: boolean }) => void; onClose?: () => void; }
export declare const Schnellsuche: (p: SchnellsucheProps) => JSX.Element;
