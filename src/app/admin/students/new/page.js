'use client'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const INSTRUMENTS = ['Guitar', 'Piano', 'Drums', 'Vocals', 'Violin']
const PLAN_OPTIONS = [
  { count: 4,  plan: 'Monthly',     label: 'Monthly',     sub: '4 sessions' },
  { count: 8,  plan: 'Bi-Monthly',  label: 'Bi-Monthly',  sub: '8 sessions' },
  { count: 12, plan: 'Quarterly',   label: 'Quarterly',   sub: '12 sessions' },
  { count: 24, plan: 'Semi-Annual', label: 'Semi-Annual', sub: '24 sessions' },
]

function NewStudentForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [teachers, setTeachers] = useState([])
  const [form, setForm] = useState({
    name: '',
    whatsapp_number: '',
    parent_whatsapp_number: '',
    email: '',
    instrument: '',
    assigned_teacher_id: searchParams.get('teacher') || '',
  })
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [duration, setDuration]         = useState('60')
  const [lessonFormat, setLessonFormat] = useState('Home')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => {
    const supabase = createClient()
    supabase.from('teachers').select('id, name, instrument').order('name').then(({ data }) => setTeachers(data || []))
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name) { setError('Student name is required'); return }
    setLoading(true)
    setError('')
    try {
      // 1. Create student via API (returns id)
      const studentRes = await fetch('/api/admin/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:      form.name,
          whatsapp:  form.whatsapp_number || null,
          email:     form.email || null,
          instrument: form.instrument || null,
          teacher_id: form.assigned_teacher_id || null,
        }),
      })
      const studentData = await studentRes.json()
      if (!studentRes.ok) throw new Error(studentData.error || 'Failed to create student')

      // 2. If plan selected and teacher assigned, create lesson plan sessions
      if (selectedPlan && form.assigned_teacher_id) {
        const opt = PLAN_OPTIONS.find(o => o.count === selectedPlan)
        const groupId = selectedPlan > 1 ? crypto.randomUUID() : null
        const base = {
          teacher_id:    form.assigned_teacher_id,
          student_id:    studentData.id,
          instrument:    form.instrument || null,
          lesson_format: lessonFormat,
          duration:      parseInt(duration),
          plan:          opt.plan,
          group_id:      groupId,
          status:        'upcoming',
          booking_date:  null,
          booking_time:  null,
        }
        const payload = selectedPlan === 1 ? base : Array.from({ length: selectedPlan }, () => ({ ...base }))
        await fetch('/api/admin/lesson-plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        router.push('/admin/lesson-plans')
      } else {
        router.push('/admin/students')
      }
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const inputStyle = {
    width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px', padding: '0.75rem 1rem', color: '#fff', fontSize: '0.93rem',
    outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
  }
  const labelStyle = { display: 'block', fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', marginBottom: '0.4rem', letterSpacing: '0.04em' }

  return (
    <div style={{ maxWidth: '560px' }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <p style={{ fontSize: '0.75rem', letterSpacing: '0.14em', color: '#E8633A', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Admin · Students</p>
        <h1 style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: '2.5rem', color: '#fff', letterSpacing: '0.02em', margin: 0 }}>Add New Student</h1>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        {/* Student details */}
        <div>
          <label style={labelStyle}>Student Name *</label>
          <input style={inputStyle} value={form.name} onChange={e => set('name', e.target.value)} placeholder="Alex Johnson" required />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={labelStyle}>WhatsApp Number</label>
            <input style={inputStyle} value={form.whatsapp_number} onChange={e => set('whatsapp_number', e.target.value)} placeholder="971XXXXXXXXX" />
          </div>
          <div>
            <label style={labelStyle}>Email</label>
            <input type="email" style={inputStyle} value={form.email} onChange={e => set('email', e.target.value)} placeholder="student@email.com" />
          </div>
        </div>

        <div>
          <label style={labelStyle}>Parent WhatsApp Number</label>
          <input style={inputStyle} value={form.parent_whatsapp_number} onChange={e => set('parent_whatsapp_number', e.target.value)} placeholder="971XXXXXXXXX (optional)" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={labelStyle}>Instrument</label>
            <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.instrument} onChange={e => set('instrument', e.target.value)}>
              <option value="">Select instrument</option>
              {INSTRUMENTS.map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Assign Teacher</label>
            <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.assigned_teacher_id} onChange={e => set('assigned_teacher_id', e.target.value)}>
              <option value="">Select teacher</option>
              {teachers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.instrument})</option>)}
            </select>
          </div>
        </div>

        {/* Plan selection */}
        <div style={{ marginTop: '0.5rem', padding: '1.4rem', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px' }}>
          <div style={{ fontSize: '0.78rem', letterSpacing: '0.1em', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '1rem' }}>
            Initial Lesson Plan <span style={{ color: 'rgba(255,255,255,0.2)', textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: selectedPlan ? '1rem' : 0 }}>
            {/* None option */}
            <button type="button" onClick={() => setSelectedPlan(null)} style={{
              flex: '1 1 0', minWidth: '70px', padding: '0.55rem 0.2rem', borderRadius: '8px', cursor: 'pointer', textAlign: 'center',
              border: !selectedPlan ? '1px solid #E8633A' : '1px solid rgba(255,255,255,0.1)',
              background: !selectedPlan ? 'rgba(232,99,58,0.12)' : 'rgba(255,255,255,0.03)',
              fontFamily: 'inherit', transition: 'all 0.15s',
            }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 500, color: !selectedPlan ? '#E8633A' : 'rgba(255,255,255,0.5)' }}>None</div>
              <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.25)', marginTop: '2px' }}>skip</div>
            </button>

            {PLAN_OPTIONS.map(o => (
              <button key={o.count} type="button" onClick={() => setSelectedPlan(o.count)} style={{
                flex: '1 1 0', minWidth: '70px', padding: '0.55rem 0.2rem', borderRadius: '8px', cursor: 'pointer', textAlign: 'center',
                border: selectedPlan === o.count ? '1px solid #E8633A' : '1px solid rgba(255,255,255,0.1)',
                background: selectedPlan === o.count ? 'rgba(232,99,58,0.12)' : 'rgba(255,255,255,0.03)',
                fontFamily: 'inherit', transition: 'all 0.15s',
              }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 500, color: selectedPlan === o.count ? '#E8633A' : 'rgba(255,255,255,0.6)' }}>{o.label}</div>
                <div style={{ fontSize: '0.62rem', color: 'rgba(255,255,255,0.3)', marginTop: '2px' }}>{o.sub}</div>
              </button>
            ))}
          </div>

          {selectedPlan && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={labelStyle}>Lesson Format</label>
                <select style={{ ...inputStyle, cursor: 'pointer' }} value={lessonFormat} onChange={e => setLessonFormat(e.target.value)}>
                  <option value="Home">Home</option>
                  <option value="Online">Online</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Duration</label>
                <select style={{ ...inputStyle, cursor: 'pointer' }} value={duration} onChange={e => setDuration(e.target.value)}>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">60 min</option>
                </select>
              </div>
            </div>
          )}

          {selectedPlan && !form.assigned_teacher_id && (
            <p style={{ fontSize: '0.78rem', color: '#F5A623', marginTop: '0.75rem', margin: '0.75rem 0 0' }}>
              ⚠ Assign a teacher above to create the lesson plan.
            </p>
          )}
        </div>

        {error && (
          <div style={{ background: 'rgba(220,50,50,0.1)', border: '1px solid rgba(220,50,50,0.3)', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.85rem', color: '#ff6b6b' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
          <button type="submit" disabled={loading} style={{
            flex: 1, padding: '0.85rem', borderRadius: '8px', border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
            background: '#E8633A', color: '#fff', fontSize: '0.95rem', fontWeight: 500, opacity: loading ? 0.7 : 1,
          }}>
            {loading ? 'Adding...' : selectedPlan && form.assigned_teacher_id ? `Add Student & Create ${selectedPlan} Sessions` : 'Add Student'}
          </button>
          <button type="button" onClick={() => router.back()} style={{
            padding: '0.85rem 1.4rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)',
            background: 'transparent', color: 'rgba(255,255,255,0.5)', fontSize: '0.95rem', cursor: 'pointer',
          }}>Cancel</button>
        </div>
      </form>
    </div>
  )
}

export default function NewStudentPage() {
  return <Suspense fallback={<div style={{ color: '#fff', padding: '2rem' }}>Loading...</div>}><NewStudentForm /></Suspense>
}
