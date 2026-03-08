// app/dashboard/settings/page.tsx
"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { sanitizeInput, getCSRFToken } from "@/lib/sanitize";
import { Save, Loader2, CheckCircle2 } from "lucide-react";
import type { Profile } from "@/lib/types";

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (data) setProfile(data as Profile);
      }
      setLoading(false);
    };
    fetchProfile();
  }, []);

  const handleSave = async () => {
    if (!profile) return;

    setSaving(true);
    setError("");
    setSaved(false);

    try {
      // Security Measure #2: Sanitize all inputs
      const sanitizedProfile = {
        full_name: sanitizeInput(profile.full_name),
        company_name: sanitizeInput(profile.company_name),
        phone: sanitizeInput(profile.phone),
        address: sanitizeInput(profile.address),
      };

      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("profiles")
        .update(sanitizedProfile)
        .eq("id", profile.id);

      if (updateError) throw updateError;

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className='flex items-center justify-center h-full'>
        <Loader2 className='w-6 h-6 text-zinc-500 animate-spin' />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className='p-6 max-w-2xl space-y-6'>
      <div>
        <h1 className='text-xl font-semibold text-zinc-100'>Settings</h1>
        <p className='text-sm text-zinc-500 mt-0.5'>
          Manage your profile information
        </p>
      </div>

      <div className='bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-5'>
        {error && (
          <div className='bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-red-400 text-sm'>
            {error}
          </div>
        )}

        <div className='grid grid-cols-2 gap-4'>
          <div className='space-y-2'>
            <label className='block text-sm font-medium text-zinc-300'>
              Full Name
            </label>
            <input
              type='text'
              value={profile.full_name}
              onChange={(e) =>
                setProfile({ ...profile, full_name: e.target.value })
              }
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
            />
          </div>
          <div className='space-y-2'>
            <label className='block text-sm font-medium text-zinc-300'>
              Company Name
            </label>
            <input
              type='text'
              value={profile.company_name}
              onChange={(e) =>
                setProfile({ ...profile, company_name: e.target.value })
              }
              className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
            />
          </div>
        </div>

        <div className='space-y-2'>
          <label className='block text-sm font-medium text-zinc-300'>
            Email
          </label>
          <input
            type='email'
            value={profile.email}
            disabled
            className='w-full px-3 py-2.5 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm text-zinc-500 cursor-not-allowed'
          />
          <p className='text-xs text-zinc-600'>
            Email is managed by authentication and cannot be changed here.
          </p>
        </div>

        <div className='space-y-2'>
          <label className='block text-sm font-medium text-zinc-300'>
            Phone
          </label>
          <input
            type='tel'
            value={profile.phone}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors'
            placeholder='+60 12-345 6789'
          />
        </div>

        <div className='space-y-2'>
          <label className='block text-sm font-medium text-zinc-300'>
            Address
          </label>
          <textarea
            value={profile.address}
            onChange={(e) =>
              setProfile({ ...profile, address: e.target.value })
            }
            rows={3}
            className='w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 transition-colors resize-none'
            placeholder='Your business address'
          />
        </div>

        <div className='flex items-center gap-3 pt-2'>
          <button
            onClick={handleSave}
            disabled={saving}
            className='inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm font-semibold text-white transition-colors'
          >
            {saving ? (
              <Loader2 className='w-4 h-4 animate-spin' />
            ) : (
              <Save className='w-4 h-4' />
            )}
            {saving ? "Saving..." : "Save Changes"}
          </button>
          {saved && (
            <span className='inline-flex items-center gap-1 text-sm text-emerald-400'>
              <CheckCircle2 className='w-4 h-4' />
              Saved
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
