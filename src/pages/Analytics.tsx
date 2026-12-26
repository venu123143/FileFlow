import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, subDays } from "date-fns"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Link2,
  RefreshCw,
  Share2,
  Upload,
  Zap,
  Hourglass,
  CheckCircle,
  AlertCircle,
  XCircle,
  HardDrive,
  Image as ImageIcon,
  Video as VideoIcon,
  Music,
  FileText,
  Folder,
  Table2,
  ChevronDown,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useDashboard } from "@/contexts/DashboardContext"
import analyticsApi from "@/api/analytics.api"
import { cn, formatFileSize } from "@/lib/utils"

/* Categorical palette tuned for both light & dark surfaces */
const chartTheme = `
.viz {
  --series-1: #3b82f6;
  --series-2: #f97316;
  --series-3: #10b981;
  --viz-grid: rgba(148, 163, 184, 0.16);
  --viz-axis: rgba(148, 163, 184, 0.25);
  --viz-muted: #64748b;
}
.dark .viz {
  --series-1: #60a5fa;
  --series-2: #fb923c;
  --series-3: #34d399;
  --viz-grid: rgba(148, 163, 184, 0.1);
  --viz-axis: rgba(148, 163, 184, 0.2);
  --viz-muted: #94a3b8;
}
`

const RANGES = [7, 30, 90] as const
type Range = (typeof RANGES)[number]

interface DayRow {
  date: string
  uploads_today: number
  downloads_today: number
  shares_created_today: number
  public_links_created_today: number
  total_size: number
}

const dayKey = (d: Date) => format(d, "yyyy-MM-dd")

/** Fill missing activity dates so time-series axes remain continuous. */
function fillDays(rows: DayRow[], days: number, endOffset = 0): DayRow[] {
  const byDate = new Map(rows.map((r) => [String(r.date).slice(0, 10), r]))
  const out: DayRow[] = []
  let lastSize = 0
  const first = [...byDate.values()].sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  )[0]
  if (first) lastSize = Number(first.total_size) || 0

  for (let i = days - 1 + endOffset; i >= endOffset; i--) {
    const key = dayKey(subDays(new Date(), i))
    const row = byDate.get(key)
    if (row?.total_size !== undefined) lastSize = Number(row.total_size)
    out.push({
      date: key,
      uploads_today: Number(row?.uploads_today) || 0,
      downloads_today: Number(row?.downloads_today) || 0,
      shares_created_today: Number(row?.shares_created_today) || 0,
      public_links_created_today: Number(row?.public_links_created_today) || 0,
      total_size: lastSize,
    })
  }
  return out
}

const sum = (rows: DayRow[], key: keyof DayRow) =>
  rows.reduce((s, r) => s + (Number(r[key]) || 0), 0)
const shortDate = (key: string) => format(new Date(`${key}T00:00:00`), "MMM d")

interface TooltipPayloadItem {
  dataKey: string
  name: string
  value: number
  color?: string
  stroke?: string
}

function ChartTooltip({
  active,
  payload,
  label,
  valueFormat,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
  valueFormat?: (value: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border/80 bg-popover/95 backdrop-blur-sm px-2.5 py-1.5 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      <div className="space-y-0.5">
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: p.color || p.stroke }}
                aria-hidden
              />
              {p.name}
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {valueFormat ? valueFormat(p.value) : p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

const axisProps = {
  tick: { fontSize: 11, fill: "var(--viz-muted)" },
  tickLine: false,
  axisLine: { stroke: "var(--viz-axis)" },
}

function DeltaBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) {
    return (
      <span className="text-[11px] text-muted-foreground">
        {current > 0 ? "+New" : "0%"}
      </span>
    )
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) {
    return <span className="text-[11px] text-muted-foreground">0%</span>
  }
  const positive = pct > 0
  const Icon = positive ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        positive
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {Math.abs(pct)}%
    </span>
  )
}

function MetricTile({
  icon: Icon,
  iconColor,
  iconBg,
  label,
  value,
  previous,
  today,
}: {
  icon: LucideIcon
  iconColor: string
  iconBg: string
  label: string
  value: number
  previous: number
  today: number
}) {
  return (
    <div className="rounded-xl border bg-card p-3.5 shadow-2xs transition-colors hover:border-border/80">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
              iconBg,
              iconColor
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="truncate text-xs font-medium text-muted-foreground">
            {label}
          </span>
        </div>
        <DeltaBadge current={value} previous={previous} />
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-xl font-semibold tracking-tight tabular-nums">
          {value.toLocaleString()}
        </p>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {today} today
        </span>
      </div>
    </div>
  )
}

export function Analytics() {
  const {
    storageOverview,
    analyticsSummary,
    cacheQueueMetrics,
    isLoading,
    error,
    refreshStorageOverview,
    refreshAnalyticsSummary,
    refreshCacheQueueMetrics,
  } = useDashboard()

  const [range, setRange] = useState<Range>(30)
  const [refreshing, setRefreshing] = useState(false)
  const [showTable, setShowTable] = useState(false)

  const end = dayKey(new Date())
  const start = dayKey(subDays(new Date(), range - 1))
  const prevEnd = dayKey(subDays(new Date(), range))
  const prevStart = dayKey(subDays(new Date(), range * 2 - 1))

  const useSummary = range === 30 && !!analyticsSummary
  const currentQuery = useQuery({
    queryKey: ["analyticsRange", start, end],
    queryFn: async () =>
      (await analyticsApi.getAnalyticsByDateRange(start, end)).data as DayRow[],
    enabled: !useSummary,
  })
  const previousQuery = useQuery({
    queryKey: ["analyticsRange", prevStart, prevEnd],
    queryFn: async () =>
      (await analyticsApi.getAnalyticsByDateRange(prevStart, prevEnd))
        .data as DayRow[],
  })

  const rawCurrent: DayRow[] | undefined = useSummary
    ? analyticsSummary!.last30Days
    : currentQuery.data

  const days = useMemo(() => {
    if (!rawCurrent) return null
    const rows = fillDays(rawCurrent, range)
    if (storageOverview && rows.length) {
      rows[rows.length - 1]!.total_size = storageOverview.storage.totalSize
    }
    return rows
  }, [rawCurrent, range, storageOverview])

  const prevDays = useMemo(
    () => (previousQuery.data ? fillDays(previousQuery.data, range, range) : null),
    [previousQuery.data, range]
  )

  const fileCategories = useMemo(() => {
    if (!storageOverview) return []
    const s = storageOverview.storage
    const total = Math.max(s.totalSize, 1)
    return [
      {
        name: "Videos",
        size: s.videoSize,
        count: s.videoCount,
        pct: (s.videoSize / total) * 100,
        color: "bg-blue-500",
        dot: "#3b82f6",
        icon: VideoIcon,
      },
      {
        name: "Images",
        size: s.imageSize,
        count: s.imageCount,
        pct: (s.imageSize / total) * 100,
        color: "bg-violet-500",
        dot: "#8b5cf6",
        icon: ImageIcon,
      },
      {
        name: "Documents",
        size: s.documentSize,
        count: s.documentCount,
        pct: (s.documentSize / total) * 100,
        color: "bg-emerald-500",
        dot: "#10b981",
        icon: FileText,
      },
      {
        name: "Audio",
        size: s.audioSize,
        count: s.audioCount,
        pct: (s.audioSize / total) * 100,
        color: "bg-amber-500",
        dot: "#f59e0b",
        icon: Music,
      },
      {
        name: "Other",
        size: s.otherSize ?? 0,
        count: s.otherCount ?? 0,
        pct: ((s.otherSize ?? 0) / total) * 100,
        color: "bg-slate-400",
        dot: "#94a3b8",
        icon: Folder,
      },
    ].sort((a, b) => b.size - a.size)
  }, [storageOverview])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await Promise.all([
        refreshStorageOverview(),
        refreshAnalyticsSummary(),
        refreshCacheQueueMetrics(),
        currentQuery.refetch(),
        previousQuery.refetch(),
      ])
      toast.success("Analytics updated")
    } catch {
      toast.error("Couldn't refresh analytics. Try again.")
    } finally {
      setRefreshing(false)
    }
  }

  const loading = isLoading || !days
  const percent = storageOverview
    ? Math.min(parseFloat(storageOverview.storageUsedPercentage), 100)
    : 0
  const today = storageOverview?.todayActivity

  return (
    <div className="viz mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-5">
      <style>{chartTheme}</style>

      {/* Compact Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Analytics</h1>
          <p className="text-xs text-muted-foreground">
            Storage breakdown and file activity over the last {range} days
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            role="group"
            aria-label="Time range"
            className="inline-flex items-center rounded-lg border bg-muted/40 p-0.5"
          >
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className={cn(
                  "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                  range === r
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {r}d
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh analytics"
            className="h-8 w-8"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </Button>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          Couldn&apos;t load analytics: {error}
        </p>
      )}

      {/* Row 1: Storage Overview + File Type Breakdown (side-by-side compact banner) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Storage Quota Card */}
        <div className="lg:col-span-5 rounded-xl border bg-card p-4 flex flex-col justify-between gap-3">
          {!storageOverview ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <HardDrive className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Storage Used
                    </p>
                    <p className="text-lg font-semibold tracking-tight leading-tight">
                      {formatFileSize(storageOverview.storageUsed)}
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        / {formatFileSize(storageOverview.storageQuota)}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">
                  {percent.toFixed(1)}%
                </span>
              </div>

              {/* Segmented multi-color storage bar */}
              <div className="space-y-1.5">
                <div
                  className="flex h-2 w-full overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  {storageOverview.storage.totalSize > 0 ? (
                    fileCategories
                      .filter((c) => c.size > 0)
                      .map((c) => {
                        const quotaPct =
                          (c.size / Math.max(storageOverview.storageQuota, 1)) * 100
                        return (
                          <div
                            key={c.name}
                            className={cn("h-full first:rounded-l-full last:rounded-r-full", c.color)}
                            style={{ width: `${Math.max(quotaPct, 0.8)}%` }}
                            title={`${c.name}: ${formatFileSize(c.size)}`}
                          />
                        )
                      })
                  ) : null}
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {formatFileSize(Math.max(storageOverview.storageRemaining, 0))} free
                  </span>
                  <span>
                    {storageOverview.storage.totalFiles.toLocaleString()} files ·{" "}
                    {storageOverview.storage.totalFolders.toLocaleString()} folders
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* File Type Distribution Card */}
        <div className="lg:col-span-7 rounded-xl border bg-card p-4 flex flex-col justify-between gap-2.5">
          {!storageOverview ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">
                  Storage by Type
                </p>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {formatFileSize(storageOverview.storage.totalSize)} total
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {fileCategories.map((cat) => {
                  const CatIcon = cat.icon
                  return (
                    <div
                      key={cat.name}
                      className="rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ background: cat.dot }}
                        />
                        <span className="truncate font-medium text-foreground">
                          {cat.name}
                        </span>
                        <CatIcon className="h-3 w-3 ml-auto opacity-60 shrink-0" />
                      </div>
                      <p className="mt-1 text-sm font-semibold tabular-nums">
                        {formatFileSize(cat.size)}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {cat.count} {cat.count === 1 ? "file" : "files"}
                      </p>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 2: 4 Compact KPI Tiles (Period Total + vs Previous + Today count) */}
      <section
        aria-label={`Totals for the last ${range} days`}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {loading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[88px] rounded-xl" />)
        ) : (
          <>
            <MetricTile
              icon={Upload}
              iconColor="text-blue-600 dark:text-blue-400"
              iconBg="bg-blue-500/10"
              label={`Uploads (${range}d)`}
              value={sum(days!, "uploads_today")}
              previous={prevDays ? sum(prevDays, "uploads_today") : 0}
              today={today?.uploads ?? 0}
            />
            <MetricTile
              icon={Download}
              iconColor="text-orange-600 dark:text-orange-400"
              iconBg="bg-orange-500/10"
              label={`Downloads (${range}d)`}
              value={sum(days!, "downloads_today")}
              previous={prevDays ? sum(prevDays, "downloads_today") : 0}
              today={today?.downloads ?? 0}
            />
            <MetricTile
              icon={Share2}
              iconColor="text-emerald-600 dark:text-emerald-400"
              iconBg="bg-emerald-500/10"
              label={`Shares (${range}d)`}
              value={sum(days!, "shares_created_today")}
              previous={prevDays ? sum(prevDays, "shares_created_today") : 0}
              today={today?.shares ?? 0}
            />
            <MetricTile
              icon={Link2}
              iconColor="text-violet-600 dark:text-violet-400"
              iconBg="bg-violet-500/10"
              label={`Public Links (${range}d)`}
              value={sum(days!, "public_links_created_today")}
              previous={prevDays ? sum(prevDays, "public_links_created_today") : 0}
              today={today?.publicLinks ?? 0}
            />
          </>
        )}
      </section>

      {/* Row 3: Two Side-by-Side Compact Charts (Daily Activity + Storage Growth) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Activity Trend */}
        <div className="lg:col-span-7 rounded-xl border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold leading-none">Daily Activity</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Uploads, downloads &amp; shares per day
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {[
                { label: "Uploads", color: "var(--series-1)" },
                { label: "Downloads", color: "var(--series-2)" },
                { label: "Shares", color: "var(--series-3)" },
              ].map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: item.color }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div
              className="h-48 w-full"
              role="img"
              aria-label={`Daily activity over the last ${range} days`}
            >
              <ResponsiveContainer>
                <LineChart
                  data={days!}
                  margin={{ top: 6, right: 8, bottom: 0, left: -20 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDate}
                    minTickGap={28}
                    {...axisProps}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={40}
                    {...axisProps}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--viz-axis)" }}
                    content={<ChartTooltip />}
                    labelFormatter={(l: string) => shortDate(l)}
                  />
                  <Line
                    name="Uploads"
                    dataKey="uploads_today"
                    stroke="var(--series-1)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 3.5 }}
                  />
                  <Line
                    name="Downloads"
                    dataKey="downloads_today"
                    stroke="var(--series-2)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 3.5 }}
                  />
                  <Line
                    name="Shares"
                    dataKey="shares_created_today"
                    stroke="var(--series-3)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 3.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Storage Growth */}
        <div className="lg:col-span-5 rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold leading-none">Storage Growth</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Cumulative file size over time
              </p>
            </div>
            {storageOverview && (
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                Now {formatFileSize(storageOverview.storage.totalSize)}
              </span>
            )}
          </div>

          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div
              className="h-48 w-full"
              role="img"
              aria-label={`Storage growth over the last ${range} days`}
            >
              <ResponsiveContainer>
                <AreaChart
                  data={days!}
                  margin={{ top: 6, right: 8, bottom: 0, left: -8 }}
                >
                  <defs>
                    <linearGradient id="storageFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--series-1)"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--series-1)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDate}
                    minTickGap={28}
                    {...axisProps}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatFileSize(v)}
                    width={58}
                    {...axisProps}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--viz-axis)" }}
                    content={
                      <ChartTooltip valueFormat={(v: number) => formatFileSize(v)} />
                    }
                    labelFormatter={(l: string) => shortDate(l)}
                  />
                  <Area
                    name="Storage"
                    dataKey="total_size"
                    type="monotone"
                    stroke="var(--series-1)"
                    strokeWidth={2}
                    fill="url(#storageFill)"
                    activeDot={{ r: 3.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Slim Inline Footer Strip — Cache Queue Status + Optional Daily Log Toggle */}
      <div className="rounded-xl border bg-card px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!cacheQueueMetrics ? (
            <Skeleton className="h-5 w-72" />
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <span className="font-medium text-foreground">
                Cache Queue
                <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                  {cacheQueueMetrics.total}
                </span>
              </span>
              {[
                {
                  label: "Completed",
                  value: cacheQueueMetrics.completed,
                  icon: CheckCircle,
                  color: "text-emerald-500",
                },
                {
                  label: "Active",
                  value: cacheQueueMetrics.active,
                  icon: Zap,
                  color: "text-blue-500",
                },
                {
                  label: "Waiting",
                  value: cacheQueueMetrics.waiting,
                  icon: Hourglass,
                  color: "text-amber-500",
                },
                {
                  label: "Failed",
                  value: cacheQueueMetrics.failed,
                  icon: AlertCircle,
                  color: "text-rose-500",
                },
                {
                  label: "Delayed",
                  value: cacheQueueMetrics.delayed,
                  icon: RefreshCw,
                  color: "text-violet-500",
                },
                {
                  label: "Skipped",
                  value: cacheQueueMetrics.skipped || 0,
                  icon: XCircle,
                  color: "text-slate-400",
                },
              ].map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1 text-muted-foreground"
                >
                  <item.icon className={cn("h-3.5 w-3.5", item.color)} aria-hidden />
                  <span>{item.label}</span>
                  <strong className="font-semibold text-foreground tabular-nums">
                    {item.value}
                  </strong>
                </span>
              ))}
            </div>
          )}

          {!loading && days && (
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors ml-auto"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{showTable ? "Hide daily log" : "Daily log"}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  showTable && "rotate-180"
                )}
              />
            </button>
          )}
        </div>

        {showTable && days && (
          <div className="mt-3 max-h-52 overflow-auto rounded-lg border text-xs">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-muted/90 backdrop-blur-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Date</th>
                  <th className="px-3 py-1.5 text-right font-medium">Uploads</th>
                  <th className="px-3 py-1.5 text-right font-medium">Downloads</th>
                  <th className="px-3 py-1.5 text-right font-medium">Shares</th>
                  <th className="px-3 py-1.5 text-right font-medium">Public Links</th>
                  <th className="px-3 py-1.5 text-right font-medium">Total Size</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[...days].reverse().map((d) => (
                  <tr key={d.date} className="hover:bg-muted/30">
                    <td className="px-3 py-1.5 text-muted-foreground">
                      {shortDate(d.date)}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {d.uploads_today}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {d.downloads_today}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {d.shares_created_today}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {d.public_links_created_today}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">
                      {formatFileSize(d.total_size)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Analytics
