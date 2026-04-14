// app/admin/agents/addNewAgent/page.tsx
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { COUNTRY_OPTIONS, createAgent } from "@/services/agentService"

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

function digitsOnly(value: string) {
  return value.replace(/[^\d]/g, "")
}

export default function AddNewAgentPage() {
  const router = useRouter()

  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [company, setCompany] = React.useState("")
  const [location, setLocation] = React.useState("") // city

  // country select
  const [countryCode, setCountryCode] = React.useState<string>("EG") // default Egypt
  const selectedCountry = React.useMemo(
    () => COUNTRY_OPTIONS.find((c) => c.code === countryCode) ?? COUNTRY_OPTIONS[0],
    [countryCode]
  )

  // phone digits only (without +20)
  const [phoneLocal, setPhoneLocal] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const fullPhone = React.useMemo(() => {
    const dial = selectedCountry.dial
    const local = digitsOnly(phoneLocal)
    return local ? `${dial}${local}` : dial
  }, [selectedCountry.dial, phoneLocal])

  const canSave =
    !isSaving &&
    name.trim().length >= 2 &&
    email.trim().includes("@") &&
    location.trim().length >= 2 &&
    selectedCountry.name.trim().length >= 2 &&
    digitsOnly(phoneLocal).length >= 6 // minimal sanity check

  const onSave = async () => {
    if (!canSave) return

    setIsSaving(true)
    setError(null)

    try {
      const id = await createAgent({
        name,
        company,
        email,
        phone_number: `${selectedCountry.dial}${digitsOnly(phoneLocal)}`,
        countryCode,
        location,
      })

      router.push(`/admin/agentDetails/${encodeURIComponent(id)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create agent.")
    } finally {
      setIsSaving(false)
    }
  }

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
                value={countryCode}
                onValueChange={setCountryCode}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_OPTIONS.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name} ({c.dial})
                    </SelectItem>
                  ))}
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
                <Input value={selectedCountry.dial} readOnly className="w-[110px]" />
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
