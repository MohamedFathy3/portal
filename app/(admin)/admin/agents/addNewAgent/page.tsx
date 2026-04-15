// app/admin/agents/addNewAgent/page.tsx
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createAgent } from "@/services/agentService"
import { useAgents } from "@/hooks/useAgents"
import { useCountries } from "@/hooks/useCountries"
import { showError } from "@/lib/utils/showError"
import { showSuccess } from "@/lib/utils/showSuccess"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Save } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const AGENT_DRAFT_KEY = "add-agent-form-draft"

type AgentDraft = {
  name: string
  email: string
  company: string
  location: string
  phoneLocal: string
  countryId?: number
  countryName?: string
  countryCode?: string
  countryKey?: string
}

function digitsOnly(value: string) {
  return value.replace(/[^\d]/g, "")
}

function readCountryDialCode(country?: {
  key?: string | number | null
  dial?: string | number | null
  dial_code?: string | number | null
  phone_code?: string | number | null
}) {
  const rawValue =
    country?.key ??
    country?.dial ??
    country?.dial_code ??
    country?.phone_code ??
    ""

  const value = String(rawValue).trim()
  if (!value) return ""
  return value.startsWith("+") ? value : `+${value}`
}

function readCountryCode(country?: {
  code?: string | null
}) {
  return country?.code?.trim() || ""
}

function formatCountryOption(country: {
  name: string
  code?: string | null
  key?: string | number | null
  dial?: string | number | null
  dial_code?: string | number | null
  phone_code?: string | number | null
}) {
  const code = readCountryCode(country)
  const dial = readCountryDialCode(country)
  return [country.name, code ? `(${code})` : "", dial].filter(Boolean).join(" ")
}

function readDraft() {
  if (typeof window === "undefined") return null

  try {
    const raw = window.localStorage.getItem(AGENT_DRAFT_KEY)
    return raw ? (JSON.parse(raw) as AgentDraft) : null
  } catch {
    return null
  }
}

function writeDraft(draft: AgentDraft) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(AGENT_DRAFT_KEY, JSON.stringify(draft))
}

function clearDraft() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(AGENT_DRAFT_KEY)
}

export default function AddNewAgentPage() {
  const router = useRouter()
  const { addItem } = useAgents()
  const { countries, loading: countriesLoading, loadingMore, hasMore, loadMore } = useCountries()
  const [draftLoaded, setDraftLoaded] = React.useState(false)
  const initialDraftRef = React.useRef<AgentDraft | null>(null)
  const [countrySearch, setCountrySearch] = React.useState("")

  if (typeof window !== "undefined" && initialDraftRef.current === null) {
    initialDraftRef.current = readDraft()
  }
  const initialDraft = initialDraftRef.current

  const [name, setName] = React.useState(initialDraft?.name ?? "")
  const [email, setEmail] = React.useState(initialDraft?.email ?? "")
  const [company, setCompany] = React.useState(initialDraft?.company ?? "")
  const [location, setLocation] = React.useState(initialDraft?.location ?? "") // city

  const [countryId, setCountryId] = React.useState<number | undefined>(initialDraft?.countryId)
  const selectedCountry = React.useMemo(
    () => countries.find((country) => country.id === countryId),
    [countries, countryId]
  )
  const filteredCountries = React.useMemo(() => {
    const query = countrySearch.trim().toLowerCase()
    if (!query) return countries

    return countries.filter((country) => {
      const name = country.name.toLowerCase()
      const code = readCountryCode(country).toLowerCase()
      return name.includes(query) || code.includes(query)
    })
  }, [countries, countrySearch])

  // phone digits only (without +20)
  const [phoneLocal, setPhoneLocal] = React.useState(initialDraft?.phoneLocal ?? "")
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const fullPhone = React.useMemo(() => {
    const dial = readCountryDialCode(selectedCountry)
    const local = digitsOnly(phoneLocal)
    return local ? `${dial}${local}` : dial
  }, [phoneLocal, selectedCountry])

  React.useEffect(() => {
    if (countries.length === 0) return

    const hasSelectedCountry = countryId !== undefined
      ? countries.some((country) => country.id === countryId)
      : false

    if (hasSelectedCountry) {
      setDraftLoaded(true)
      return
    }

    const draftCountryId = initialDraft?.countryId
    if (draftCountryId && countries.some((country) => country.id === draftCountryId)) {
      setCountryId(draftCountryId)
      setDraftLoaded(true)
      return
    }

    setCountryId(countries[0]?.id)
    setDraftLoaded(true)
  }, [countries, countryId, initialDraft])

  React.useEffect(() => {
    if (!draftLoaded) return

    writeDraft({
      name,
      email,
      company,
      location,
      phoneLocal,
      countryId,
      countryName: selectedCountry?.name ?? "",
      countryCode: readCountryCode(selectedCountry),
      countryKey: readCountryDialCode(selectedCountry),
    })
  }, [company, countryId, draftLoaded, email, location, name, phoneLocal, selectedCountry])

  const canSave =
    !isSaving &&
    name.trim().length >= 2 &&
    email.trim().includes("@") &&
    location.trim().length >= 2 &&
    Boolean(countryId) &&
    digitsOnly(phoneLocal).length >= 6 // minimal sanity check

  const onSave = async () => {
    if (!countryId) {
      showError("Please select a country")
      return
    }

    if (!canSave) return

    setIsSaving(true)
    setError(null)

    try {
      const createdAgent = await createAgent({
        name,
        company,
        email,
        phone_number: `${readCountryDialCode(selectedCountry)}${digitsOnly(phoneLocal)}`,
        country_id: countryId,
        location,
      })

      clearDraft()
      addItem(createdAgent)
      showSuccess("Agent created successfully")
      router.push(`/admin/agentDetails/${encodeURIComponent(createdAgent.id)}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong. Please try again."
      setError(message)
      showError(message)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCountryScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (!hasMore || loadingMore) return

      const element = event.currentTarget
      const distanceToBottom =
        element.scrollHeight - element.scrollTop - element.clientHeight

      if (distanceToBottom < 40) {
        void loadMore()
      }
    },
    [hasMore, loadMore, loadingMore]
  )

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin/agents")}>
          <ArrowLeft className="h-4 w-4" />
          Back to agents
        </Button>

        <Button
          className="gap-2 bg-orange-500 hover:bg-orange-600"
          onClick={onSave}
          disabled={!canSave}
        >
          <Save className="h-4 w-4" />
          Save
        </Button>
      </div>

      <Card className="border-muted/60">
        <CardHeader>
          <CardTitle className="text-base">Add New Agent</CardTitle>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input
                placeholder="Enter agent full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="agent@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Company (optional)</Label>
              <Input
                placeholder="Company / Partner name"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>City / Location</Label>
              <Input
                placeholder="Alexandria"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            {/* Country select first */}
            <div className="space-y-2">
              <Label>Country</Label>
              <Select
                value={countryId !== undefined ? String(countryId) : undefined}
                onValueChange={(value) => setCountryId(Number(value))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={countriesLoading ? "Loading..." : "Select country"} />
                </SelectTrigger>
                <SelectContent
                  viewportClassName="max-h-[300px] overflow-y-auto"
                  viewportProps={{
                    onScroll: handleCountryScroll,
                  }}
                >
                  <div className="sticky top-0 z-10 bg-popover p-1">
                    <Input
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="Search country or code"
                      className="h-8"
                    />
                  </div>
                  {filteredCountries.map((country) => (
                    <SelectItem key={country.id} value={String(country.id)}>
                      {formatCountryOption(country)}
                    </SelectItem>
                  ))}
                  {!countriesLoading && filteredCountries.length === 0 ? (
                    <div className="px-2 py-2 text-sm text-muted-foreground">
                      No countries found.
                    </div>
                  ) : null}
                  {loadingMore ? (
                    <div className="px-2 py-2 text-sm text-muted-foreground">
                      Loading more countries...
                    </div>
                  ) : null}
                </SelectContent>
              </Select>
              <div className="text-xs text-muted-foreground">
                Country code will be applied automatically.
              </div>
            </div>

            {/* Professional phone: prefix + local digits */}
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <div className="flex gap-2">
                <Input value={readCountryDialCode(selectedCountry)} readOnly className="w-[110px]" />
                <Input
                  placeholder="Local number (digits only)"
                  value={phoneLocal}
                  onChange={(e) => setPhoneLocal(digitsOnly(e.target.value))}
                  inputMode="numeric"
                />
              </div>
              <div className="text-xs text-muted-foreground">
                Saved as: <span className="font-medium text-[#121826]">{fullPhone}</span>
              </div>
            </div>
          </div>

          <div className="rounded-md border p-4 text-sm">
            <div className="font-medium text-[#121826]">Default Status</div>
            <div className="text-muted-foreground mt-1">
              New agents are created as <span className="font-medium">Inactive</span> by default.
              You can activate them later from the agent profile toggle.
            </div>
          </div>

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
