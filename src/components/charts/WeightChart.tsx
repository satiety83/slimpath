'use client'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, Area, AreaChart
} from 'recharts'
import { formatShortDate } from '@/lib/utils'

interface WeightEntry {
  date: string
  weight: number
}

interface WeightChartProps {
  entries: WeightEntry[]
  targetWeight?: number
  expectedData?: { date: string; expected: number }[]
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm">
        <p className="text-slate-400 text-xs">{label}</p>
        <p className="text-white font-semibold">{payload[0].value.toFixed(1)} kg</p>
      </div>
    )
  }
  return null
}

export function WeightChart({ entries, targetWeight }: WeightChartProps) {
  const data = [...entries]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((e) => ({
      date: formatShortDate(e.date),
      weight: e.weight,
    }))

  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-slate-500 text-sm">
        Noch keine Einträge vorhanden
      </div>
    )
  }

  const weights = data.map((d) => d.weight)
  const minW = Math.min(...weights) - 1
  const maxW = Math.max(...weights) + 1

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis
          dataKey="date"
          tick={{ fill: '#64748b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          domain={[minW, maxW]}
          tick={{ fill: '#64748b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${v}`}
        />
        <Tooltip content={<CustomTooltip />} />
        {targetWeight && (
          <ReferenceLine
            y={targetWeight}
            stroke="#3b82f6"
            strokeDasharray="5 5"
            label={{ value: 'Ziel', fill: '#3b82f6', fontSize: 11 }}
          />
        )}
        <Area
          type="monotone"
          dataKey="weight"
          stroke="#10b981"
          strokeWidth={2.5}
          fill="url(#weightGrad)"
          dot={false}
          activeDot={{ r: 4, fill: '#10b981' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
