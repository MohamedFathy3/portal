"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, ResponsiveContainer } from "recharts";
import { useShipments } from "@/hooks/useShipments";
import type { Scope } from "@/lib/session";
import type { ShipmentUI } from "@/types/shipment";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "../ui/button";

const chartConfig = {
  desktop: {
    label: "Shipments",
    color: "var(--chart-orange-default)",
  },
} satisfies ChartConfig;

type YearlyData = { month: string; desktop: number };
type MonthlyData = { period: string; desktop: number };

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function weekLabelFromDay(day: number): "W1" | "W2" | "W3" | "W4" {
  if (day <= 7) return "W1";
  if (day <= 14) return "W2";
  if (day <= 21) return "W3";
  return "W4";
}

function buildYearlyDataFromShipments(shipments: ShipmentUI[], year: number): YearlyData[] {
  const counts = new Array(12).fill(0);

  for (const shipment of shipments) {
    const createdAt = new Date(shipment.createdAt);
    if (Number.isNaN(createdAt.getTime())) continue;
    if (createdAt.getFullYear() !== year) continue;
    counts[createdAt.getMonth()] += 1;
  }

  return MONTHS.map((month, index) => ({
    month,
    desktop: counts[index] ?? 0,
  }));
}

function getWeeklyBreakdown(shipments: ShipmentUI[], year: number, monthIndex: number): MonthlyData[] {
  const buckets: Record<"W1" | "W2" | "W3" | "W4", number> = {
    W1: 0,
    W2: 0,
    W3: 0,
    W4: 0,
  };

  for (const shipment of shipments) {
    const createdAt = new Date(shipment.createdAt);
    if (Number.isNaN(createdAt.getTime())) continue;
    if (createdAt.getFullYear() !== year) continue;
    if (createdAt.getMonth() !== monthIndex) continue;
    buckets[weekLabelFromDay(createdAt.getDate())] += 1;
  }

  return [
    { period: "W1", desktop: buckets.W1 },
    { period: "W2", desktop: buckets.W2 },
    { period: "W3", desktop: buckets.W3 },
    { period: "W4", desktop: buckets.W4 },
  ];
}

export function ChartBar({ scope }: { scope: Scope }) {
  const { data: shipments, loading, error } = useShipments({ scope });
  const [year, setYear] = React.useState(2024);
  const [selectedMonth, setSelectedMonth] = React.useState<number | null>(null);

  const years = React.useMemo(
    () => Array.from({ length: new Date().getFullYear() - 2022 }, (_, i) => 2023 + i),
    []
  );

  React.useEffect(() => {
    setSelectedMonth(null);
  }, [year, scope]);

  const yearlyData = React.useMemo(() => buildYearlyDataFromShipments(shipments, year), [shipments, year]);

  const displayedData: (YearlyData | MonthlyData)[] = React.useMemo(() => {
    if (selectedMonth === null) {
      return yearlyData;
    }

    return getWeeklyBreakdown(shipments, year, selectedMonth);
  }, [selectedMonth, shipments, year, yearlyData]);

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Shipments Overview</CardTitle>
            <CardDescription>
              {selectedMonth !== null ? `${MONTHS[selectedMonth]} ${year}` : `Year ${year}`}
            </CardDescription>
          </div>

          <div className="flex items-center gap-3">
            {selectedMonth !== null && (
              <Button
                className=" bg-[#f26d21] hover:bg-[#f26d21]/90 font-bold"
                size="sm"
                onClick={() => setSelectedMonth(null)}
              >
                Back to Months
              </Button>
            )}

            <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
              <SelectTrigger className="w-[110px]">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                {years.map((entry) => (
                  <SelectItem key={entry} value={String(entry)}>
                    {entry}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="h-[35vh] w-full">
        <ChartContainer config={chartConfig} className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={displayedData}
              onClick={(event) => {
                const month = event.activePayload?.[0]?.payload?.month;

                if (selectedMonth === null && typeof month === "string") {
                  setSelectedMonth(MONTHS.findIndex((entry) => entry === month));
                  return;
                }

                if (selectedMonth !== null && !event.activePayload?.length) {
                  setSelectedMonth(null);
                }
              }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey={selectedMonth !== null ? "period" : "month"}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: string) => (selectedMonth !== null ? value : value.slice(0, 3))}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <Bar
                dataKey="desktop"
                radius={8}
                fill="var(--color-desktop)"
                activeBar={{ fill: "var(--chart-orange-hover)" }}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>

      <CardFooter className="text-sm text-muted-foreground flex flex-col items-start gap-1">
        <div className="flex items-center gap-2 font-medium text-foreground">
          Trending up this year <TrendingUp className="h-4 w-4" />
        </div>
        {loading ? "Loading shipments..." : error ? error : "Click a month to view detailed breakdown"}
      </CardFooter>
    </Card>
  );
}
