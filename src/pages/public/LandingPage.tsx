import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Compass,
  Navigation,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { DemoDataNotice } from '../../components/ui/DemoDataNotice';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import heroTransitImg from '../../assets/images/hero_bangalore_transit_1797256095384.jpg';
import transitShelterImg from '../../assets/images/mobility_transit_shelter_1797256096698.jpg';

const HERO_IMAGE = heroTransitImg;
const SHELTER_IMAGE = transitShelterImg;

export function LandingPage() {
  const { startDemoSession } = useAuth();
  const navigate = useNavigate();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [shelterImgFailed, setShelterImgFailed] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'passenger' | 'driver' | null>(null);
  const [metrics, setMetrics] = useState({
    activeRoutes: 6,
    totalStops: 15,
    trackedDemoBuses: 9,
    avgOccupancyPct: 54,
    avgReliabilityScore: 78,
  });

  useEffect(() => {
    api
      .getOverview()
      .then((res) => {
        setMetrics({
          activeRoutes: res.metrics.activeRoutes,
          totalStops: res.metrics.totalStops,
          trackedDemoBuses: res.metrics.trackedDemoBuses,
          avgOccupancyPct: res.metrics.avgOccupancyPct,
          avgReliabilityScore: res.metrics.avgReliabilityScore,
        });
      })
      .catch(() => {
        // Keep initial demonstration summary values if overview call is unavailable
      });
  }, []);

  const handleQuickDemo = async (role: 'passenger' | 'driver') => {
    setDemoLoading(role);
    try {
      await startDemoSession(role);
      navigate(role === 'driver' ? '/driver/dashboard' : '/passenger/dashboard');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Split */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold text-teal-700">
                  Bengaluru Public Transport Intelligence · College Demonstration Platform
                </p>
                <h1
                  className="mt-3 font-display font-bold tracking-tight text-slate-900 leading-[1.12]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  Clearer BMTC commutes with real-time crowd intelligence.
                </h1>
                <p className="mt-5 text-base leading-relaxed text-slate-600 max-w-xl">
                  NammaBus combines simulated corridor tracking, confidence-scored passenger crowd
                  reports, smart less-crowded bus recommendations, and Gemini-assisted commuter
                  advisories in a unified mobility platform for Bangalore.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => handleQuickDemo('passenger')}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {demoLoading === 'passenger' ? 'Opening Passenger Demo...' : 'Explore Passenger Dashboard'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/login"
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Sign In or Setup Admin
                  </Link>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span>OpenStreetMap + Leaflet Tracking</span>
                  <span aria-hidden="true">·</span>
                  <span>MongoDB Atlas Ready</span>
                  <span aria-hidden="true">·</span>
                  <span>Privacy-First Sensor Architecture</span>
                </div>
              </div>

              <div className="lg:col-span-6 flex items-center">
                <div className="w-full aspect-[16/10] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Modern electric BMTC city bus approaching a minimalist glass shelter along a tree-lined Bengaluru avenue"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover object-center"
                    />
                  ) : (
                    <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-teal-50 p-8 text-center">
                      <Navigation className="h-10 w-10 text-teal-700" />
                      <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                        Bengaluru Smart Corridor Network
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        Outer Ring Road · Whitefield · Electronic City · KIA Airport
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width 4-column KPI proof row below hero split */}
            <div className="mt-12 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 lg:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Demo BMTC Corridors</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {metrics.activeRoutes} Routes / {metrics.totalStops} Stops
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Simulated Active Fleet</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {metrics.trackedDemoBuses} Tracked Buses
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Mean Corridor Crowd</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
                  {metrics.avgOccupancyPct}% Occupancy
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Crowd Confidence Index</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {metrics.avgReliabilityScore}% Reliability
                </p>
              </div>
            </div>

            <div className="mt-6">
              <DemoDataNotice />
            </div>
          </div>
        </section>

        {/* Core Innovation Modules (Asymmetric Bento) */}
        <section id="capabilities" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-teal-700">Core Intelligence Modules</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built for urban transit reliability, not guesswork.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Seven modular intelligence engines work together to turn scattered commuter reports and
              simulated sensor feeds into actionable boarding choices.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Marquee Card 1 */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">01. Live Tracking & Crowd Fusion</p>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                  Smart Bus Tracking with Reliability-Scored Occupancy
                </h3>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Track simulated BMTC corridors on OpenStreetMap with real-time ETAs. Every bus
                  displays a blended crowd score computed from historical corridor baselines, fresh
                  passenger submissions, and simulated edge door-counter telemetry—paired with a
                  transparent 0–100 reliability confidence score.
                </p>
              </div>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-5 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">Freshness Weighting</p>
                  <p className="mt-1 text-slate-500">Time-decayed 45-minute report window</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Consensus Check</p>
                  <p className="mt-1 text-slate-500">Flags contradictory outliers automatically</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Zero Biometrics</p>
                  <p className="mt-1 text-slate-500">Aggregated anonymous door counts only</p>
                </div>
              </div>
            </div>

            {/* Visual Shelter Card */}
            <div className="lg:col-span-5 overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col">
              <div className="h-52 w-full bg-slate-100 overflow-hidden">
                {!shelterImgFailed ? (
                  <img
                    src={SHELTER_IMAGE}
                    alt="Clean urban glass commuter bus shelter along a tree-lined corridor"
                    referrerPolicy="no-referrer"
                    onError={() => setShelterImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500 text-xs">
                    Bengaluru Smart Shelter Architecture
                  </div>
                )}
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">02. Smart Recommendations</p>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                    Discover Less Crowded Trailing Buses
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Instead of boarding an overloaded bus at Silk Board or Marathahalli, commuters
                    compare trailing buses by arrival time, comfort level, and suitability score.
                  </p>
                </div>
              </div>
            </div>

            {/* Secondary Capability Tiles */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
              <Sparkles className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                03. Gemini AI Commute Advisor
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Server-side Gemini integration answers corridor questions and generates concise
                dispatch briefings for administrators from live demonstration data.
              </p>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
              <BarChart3 className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                04. Hourly Demand Prediction
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Interactive Recharts demand curves model IT corridor rush hours (08:00–10:00 and
                17:00–20:00) and suggest headway intervals per route.
              </p>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
              <Camera className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                05. Privacy-Preserving Sensor API
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Extensible edge door-counter interface engineered strictly for anonymous boarding
                and alighting tallies—no facial recognition or personal data retention.
              </p>
            </div>
          </div>
        </section>

        {/* Corridors Covered */}
        <section id="corridors" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-teal-700">Sample Bengaluru Corridors</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                  Modeled on High-Frequency BMTC Routes
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                All GPS coordinates and fleet schedules are demonstration data.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  num: '500-D',
                  corridor: 'Hebbal — Central Silk Board',
                  via: 'Outer Ring Road IT Express · Tin Factory · Marathahalli · Bellandur',
                },
                {
                  num: '356-CW',
                  corridor: 'Majestic — Electronic City Phase 1',
                  via: 'Hosur Road Tech Corridor · Jayanagar · Koramangala · Silk Board',
                },
                {
                  num: '335-E',
                  corridor: 'Majestic — Whitefield ITPL',
                  via: 'Old Airport Road · MG Road · Indiranagar · Marathahalli',
                },
                {
                  num: 'KIA-7A',
                  corridor: 'Electronic City — Kempegowda Airport',
                  via: 'Vayu Vajra AC Express · Silk Board · Hebbal · Yelahanka',
                },
                {
                  num: '500-CA',
                  corridor: 'Banashankari TTMC — Whitefield ITPL',
                  via: 'South-East Ring Corridor · Jayanagar · Silk Board · Bellandur',
                },
                {
                  num: 'G-4',
                  corridor: 'MG Road — Banashankari TTMC',
                  via: 'Central to South Heritage Link · Majestic · Jayanagar 4th Block',
                },
              ].map((item) => (
                <div
                  key={item.num}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
                >
                  <p className="font-mono text-sm font-bold text-teal-700">{item.num}</p>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                    {item.corridor}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.via}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Three Distinct Role Workspaces */}
        <section id="roles" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-teal-700">Role-Based Architecture</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Three dedicated workspaces for the full transit lifecycle.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <Activity className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                  Passenger Application
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Search routes, inspect stop ETAs, and track live maps</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Compare less crowded alternatives by personal preference</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Submit real-time crowd, delay, or breakdown reports</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => handleQuickDemo('passenger')}
                className="mt-6 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                {demoLoading === 'passenger' ? 'Loading...' : 'Open Passenger Demo'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <Compass className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                  Driver / Operator Console
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Inspect assigned demonstration bus and stop sequence</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Broadcast delay or breakdown advisories to commuters</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Step simulated GPS position and door-counter tallies</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => handleQuickDemo('driver')}
                className="mt-6 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                {demoLoading === 'driver' ? 'Loading...' : 'Open Driver Demo'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                  Administrator Control Plane
                </h3>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Manage fleet buses, BMTC routes, stops, and user accounts</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Audit auto-flagged suspicious passenger reports</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                    <span>Analyze corridor demand curves and AI dispatch briefings</span>
                  </li>
                </ul>
              </div>
              <Link
                to="/login?mode=admin"
                className="mt-6 block w-full rounded-lg bg-slate-900 px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Claim or Sign In as Admin
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 text-xs text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-900">NammaBus</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Bengaluru Smart Public Transport Intelligence Demonstration Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
