import React, { useState } from 'react';
import { DynamicCostCalculator } from './DynamicCostCalculator';
import { schoolMonthlyExVat, schoolQuote, SCHOOL_PRICING } from '../../src/departments/calc';
import { 
  Cloud, 
  DollarSign, 
  TrendingUp, 
  Layers, 
  Server, 
  Database, 
  ShieldCheck, 
  PieChart,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Users,
  GraduationCap,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Coins
} from 'lucide-react';

export const AWS_SERVICE_CATALOG = [
  {
    layer: 'L8/L6',
    service: 'ECS Fargate (Web & Workers)',
    purpose: 'Containerized Next.js UI, model gateway, and background worker queues',
    sizing: '0.5 vCPU · 1 GB RAM × 5 tasks',
    model: 'Per vCPU/GB-hour',
    monthlyZar: 2590,
    monthlyUsd: 140,
    type: 'Shared'
  },
  {
    layer: 'L3',
    service: 'RDS PostgreSQL 16 + pgvector',
    purpose: 'Tenant-isolated database with RLS, audit ledgers, and 1536-dim memory embeddings',
    sizing: 'db.t4g.medium (2 vCPU · 4 GB)',
    model: 'Instance hour + storage',
    monthlyZar: 2220,
    monthlyUsd: 120,
    type: 'Shared'
  },
  {
    layer: 'L3',
    service: 'ElastiCache Redis 7',
    purpose: 'High-speed session cache, tenant rate-limiting counters, hot Brain memory cache',
    sizing: 'cache.t4g.micro (0.5 GB)',
    model: 'Node hour',
    monthlyZar: 213,
    monthlyUsd: 11.5,
    type: 'Shared'
  },
  {
    layer: 'L3/L8',
    service: 'S3 + CloudFront CDN',
    purpose: 'Document asset uploads, Brain long-term snapshots, static web edge delivery in SA',
    sizing: 'S3 Standard-IA + Edge POP',
    model: 'Per GB stored & transferred',
    monthlyZar: 444,
    monthlyUsd: 24,
    type: 'Variable'
  },
  {
    layer: 'L6',
    service: 'SQS Standard Queue + ALB',
    purpose: 'Worker task queue for ingestion, de-ident, reports; Application Load Balancer with TLS',
    sizing: '1 ALB + multi-queues',
    model: 'Per LCU-hour & request volume',
    monthlyZar: 555,
    monthlyUsd: 30,
    type: 'Shared'
  },
  {
    layer: 'L5/L2',
    service: 'Secrets Manager, KMS & WAF',
    purpose: 'Envelope encryption for POPIA compliance; Web Application Firewall on ALB',
    sizing: '12 secrets + 3 CMKs + WAF rules',
    model: 'Per secret/key & rule requests',
    monthlyZar: 450,
    monthlyUsd: 24.3,
    type: 'Shared'
  },
  {
    layer: 'L0',
    service: 'VPC, Route 53 & NAT Gateway',
    purpose: 'Private subnets for compute & DB; outbound NAT Gateway for LLM API requests',
    sizing: '2 AZs + 1 NAT Gateway',
    model: 'Per NAT hour + data processed',
    monthlyZar: 620,
    monthlyUsd: 33.5,
    type: 'Shared'
  }
];

export const CloudAndFinance: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'per-school' | 'cohort' | 'aws'>('per-school');
  const [currency, setCurrency] = useState<'ZAR' | 'USD'>('ZAR');
  const fxRate = 18.5; // 1 USD = 18.5 ZAR

  // Cost per school calculator state
  const [educators, setEducators] = useState<number>(18);
  const [learners, setLearners] = useState<number>(577);
  const [communityRate, setCommunityRate] = useState<boolean>(false);
  const [annualBilling, setAnnualBilling] = useState<boolean>(false);

  // Compute live quote based on business planning package model
  const quote = schoolQuote(learners, educators);
  const stdMonthlyExVat = schoolMonthlyExVat(learners, educators) ?? 0;
  const stdMonthlyInclVat = stdMonthlyExVat * (1 + SCHOOL_PRICING.vat);
  const stdAnnualExVat = stdMonthlyExVat * 12 * (1 - SCHOOL_PRICING.annualDiscount);
  const comMonthlyExVat = stdMonthlyExVat * SCHOOL_PRICING.communityFactor;
  const comAnnualExVat = comMonthlyExVat * 12 * (1 - SCHOOL_PRICING.annualDiscount);
  
  const currentPayable = communityRate
    ? (annualBilling ? comAnnualExVat : comMonthlyExVat)
    : (annualBilling ? stdAnnualExVat : stdMonthlyExVat);

  const pricePerLearnerMonth = learners > 0 ? (stdMonthlyExVat / learners) : 0;
  const internalMargin = stdMonthlyExVat - (SCHOOL_PRICING.variablePerLearner * learners) - (SCHOOL_PRICING.paymentFee * stdMonthlyExVat);
  const internalMarginPct = stdMonthlyExVat > 0 ? (internalMargin / stdMonthlyExVat) * 100 : 0;

  // Presets from verified SA school archetypes
  const PRESETS = [
    { label: 'Rural Micro (60 learners, 4 staff)', l: 60, e: 4 },
    { label: 'Small Primary (250 learners, 12 staff)', l: 250, e: 12 },
    { label: 'Average SA Public (577 learners, 18 staff)', l: 577, e: 18 },
    { label: 'Standard Primary (800 learners, 26 staff)', l: 800, e: 26 },
    { label: 'Large Primary (1,500 learners, 55 staff)', l: 1500, e: 55 },
  ];

  // Standard SA Primary School Baseline for Portfolio Tab
  const BASELINE_SCHOOLS = 25;
  const BASELINE_PRICE_PER_SCHOOL = 4000;

  // Compute Total Fixed AWS Costs
  const totalFixedAwsZar = AWS_SERVICE_CATALOG.reduce((acc, s) => acc + s.monthlyZar, 0); // ~R6,475
  const totalFixedAwsUsd = AWS_SERVICE_CATALOG.reduce((acc, s) => acc + s.monthlyUsd, 0); // ~$350

  const formatMoney = (amountZar: number) => {
    if (currency === 'USD') {
      const usd = amountZar / fxRate;
      return `$${Math.round(usd).toLocaleString()}`;
    }
    return `R${Math.round(amountZar).toLocaleString('en-ZA')}`;
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="kick">BUSINESS PLANNING PACKAGE · FINANCIAL MODEL</p>
          <h1 className="text-2xl md:text-3xl font-bold mt-1 text-[#E9EDF8]">
            Cost &amp; Finance <span className="grad">Command Centre</span>
          </h1>
          <p className="text-xs text-[#CBD5E1] mt-1 max-w-2xl">
            Official per-school financial planning and unit economics model. Calculate exact institutional costs, community rates, annual prepay savings, and AWS af-south-1 infrastructure overheads.
          </p>
        </div>

        {/* Currency Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-[#0E1830] rounded-xl border border-[rgba(148,163,255,0.14)] self-start md:self-auto">
          <button
            onClick={() => setCurrency('ZAR')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              currency === 'ZAR'
                ? 'bg-[#13203C] text-[#22D3EE] border border-[#22D3EE]/40'
                : 'text-[#CBD5E1] hover:text-[#E9EDF8]'
            }`}
          >
            ZAR (R)
          </button>
          <button
            onClick={() => setCurrency('USD')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              currency === 'USD'
                ? 'bg-[#13203C] text-[#22D3EE] border border-[#22D3EE]/40'
                : 'text-[#CBD5E1] hover:text-[#E9EDF8]'
            }`}
          >
            USD ($)
          </button>
        </div>
      </div>

      {/* Main Navigation Subtabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(148,163,255,0.14)] pb-3">
        <button
          onClick={() => setActiveTab('per-school')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'per-school'
              ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
              : 'bg-[#0E1830] text-[#CBD5E1] hover:text-white border border-slate-700/50'
          }`}
        >
          <Calculator size={15} />
          <span>Per-School Cost Calculator</span>
        </button>
        <button
          onClick={() => setActiveTab('cohort')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'cohort'
              ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
              : 'bg-[#0E1830] text-[#CBD5E1] hover:text-white border border-slate-700/50'
          }`}
        >
          <TrendingUp size={15} />
          <span>Cohort &amp; Portfolio Growth</span>
        </button>
        <button
          onClick={() => setActiveTab('aws')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'aws'
              ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
              : 'bg-[#0E1830] text-[#CBD5E1] hover:text-white border border-slate-700/50'
          }`}
        >
          <Server size={15} />
          <span>AWS af-south-1 Catalog</span>
        </button>
      </div>

      {/* ================= TAB 1: PER-SCHOOL PRICING & COST CALCULATOR ================= */}
      {activeTab === 'per-school' && (
        <div className="space-y-6">
          {/* Quick Presets */}
          <div className="panel p-4 bg-[#091024] border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="kick text-[10px] text-cyan-300">SOUTH AFRICAN SCHOOL ARCHETYPE PRESETS</span>
              <span className="text-[10px] text-slate-400 font-mono">Business Planning Package Worked Examples</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => { setLearners(p.l); setEducators(p.e); }}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                    learners === p.l && educators === p.e
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-400 font-bold'
                      : 'bg-[#060A17] text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Input Controls */}
            <div className="lg:col-span-5 panel p-5 bg-[#0A1329] border border-slate-700/60 space-y-5">
              <div className="border-b border-slate-700/60 pb-3">
                <h3 className="font-bold text-white text-base">Institutional Input Parameters</h3>
                <p className="text-xs text-slate-400">Configure school headcount for dynamic pricing</p>
              </div>

              {/* Educators Slider & Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Users size={14} className="text-cyan-400" />
                    <span>Staff Users / Educators</span>
                  </label>
                  <span className="mono text-sm font-bold text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                    {educators} staff
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={80}
                  value={educators}
                  onChange={(e) => setEducators(Math.max(1, Number(e.target.value)))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>1 staff (R75/ea)</span>
                  <span>40 staff</span>
                  <span>80 staff</span>
                </div>
              </div>

              {/* Learners Slider & Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <GraduationCap size={14} className="text-emerald-400" />
                    <span>Total Learners Enrolled</span>
                  </label>
                  <span className="mono text-sm font-bold text-emerald-300 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                    {learners} learners
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={2500}
                  step={10}
                  value={learners}
                  onChange={(e) => setLearners(Math.max(1, Number(e.target.value)))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>10 learners</span>
                  <span>Tier break: 500 (R4.00/R1.50)</span>
                  <span>2,500 learners</span>
                </div>
              </div>

              {/* Tier Options & Toggles */}
              <div className="pt-2 border-t border-slate-700/60 space-y-3">
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60 border border-slate-700/50 cursor-pointer hover:bg-slate-900 transition">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-white block">Community / No-Fee Rate</span>
                    <span className="text-[10px] text-slate-400 block">50% discount for Quintile 1–3 public schools</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={communityRate}
                    onChange={(e) => setCommunityRate(e.target.checked)}
                    className="accent-cyan-400 h-4 w-4 rounded"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/60 border border-slate-700/50 cursor-pointer hover:bg-slate-900 transition">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-white block">Annual Prepayment</span>
                    <span className="text-[10px] text-emerald-400 block">Save 10% with annual up-front commitment</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={annualBilling}
                    onChange={(e) => setAnnualBilling(e.target.checked)}
                    className="accent-emerald-400 h-4 w-4 rounded"
                  />
                </label>
              </div>

              {/* Formula Reference */}
              <div className="p-3 rounded-lg bg-[#070B18] border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                <div className="text-slate-400 font-bold uppercase text-[9.5px]">Pricing Model Formula:</div>
                <div className="text-cyan-300">max(R750, R300 + R75×Staff + R4×First500 + R1.50×Above500)</div>
                <div className="text-slate-400 text-[10px] pt-1">
                  • Base Platform Fee: R300/mo · Min Floor: R750/mo
                </div>
              </div>
            </div>

            {/* Calculated Quote Output Cards */}
            <div className="lg:col-span-7 space-y-5">
              {/* Highlight Price Card */}
              <div className="panel p-6 bg-gradient-to-br from-[#0C1A38] via-[#09152E] to-[#060D20] border border-cyan-500/40 relative overflow-hidden shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-3">
                  <div>
                    <span className="kick text-[10px] text-cyan-300">ESTIMATED INSTITUTIONAL QUOTE</span>
                    <h3 className="text-lg font-bold text-white mt-0.5">
                      {communityRate ? 'Community Rate' : 'Standard Primary School Rate'}
                      {annualBilling && ' · Annual Prepayment'}
                    </h3>
                  </div>
                  <span className="chip text-[11px] border-cyan-500/40 text-cyan-300 font-mono">
                    {annualBilling ? 'Annual Billing' : 'Monthly Recurring'}
                  </span>
                </div>

                <div className="py-4 flex flex-wrap items-baseline gap-3">
                  <div className="text-4xl sm:text-5xl font-black text-white tracking-tight font-mono">
                    {formatMoney(currentPayable)}
                  </div>
                  <div className="text-sm text-slate-300 font-medium">
                    {annualBilling ? '/ year (ex VAT)' : '/ month (ex VAT)'}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-700/60 text-xs">
                  <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">Monthly Incl VAT</div>
                    <div className="font-mono font-bold text-slate-200 mt-0.5">
                      {formatMoney(communityRate ? comMonthlyExVat * 1.15 : stdMonthlyInclVat)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">Per Learner / Mo</div>
                    <div className="font-mono font-bold text-cyan-300 mt-0.5">
                      {learners > 0 ? formatMoney(communityRate ? (comMonthlyExVat / learners) : pricePerLearnerMonth) : 'n/a'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">Gross Margin</div>
                    <div className="font-mono font-bold text-emerald-400 mt-0.5">
                      {internalMarginPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">Annual Savings</div>
                    <div className="font-mono font-bold text-amber-300 mt-0.5">
                      {formatMoney((communityRate ? comMonthlyExVat : stdMonthlyExVat) * 12 * 0.1)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Detailed Line-Item Breakdown Table */}
              <div className="panel p-5 bg-[#0A1329] border border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-white flex items-center gap-2">
                    <Coins size={15} className="text-amber-400" />
                    <span>Cost Model Breakdown (Business Planning Package)</span>
                  </h4>
                  <span className="mono text-[10px] text-slate-400">Section 72 &amp; af-south-1 compliant</span>
                </div>

                <div className="divide-y divide-slate-800 text-xs font-mono">
                  <div className="py-2 flex justify-between items-center text-slate-300">
                    <span>Base Platform License (Fixed Fee)</span>
                    <span className="text-white font-semibold">R 300.00</span>
                  </div>
                  <div className="py-2 flex justify-between items-center text-slate-300">
                    <span>Educator Access ({educators} staff × R75.00)</span>
                    <span className="text-white font-semibold">R {(educators * 75).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="py-2 flex justify-between items-center text-slate-300">
                    <span>Tier 1 Learners ({Math.min(learners, 500)} learners × R4.00)</span>
                    <span className="text-white font-semibold">R {(Math.min(learners, 500) * 4).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                  </div>
                  {learners > 500 && (
                    <div className="py-2 flex justify-between items-center text-slate-300">
                      <span>Tier 2 Learners ({learners - 500} learners above 500 × R1.50)</span>
                      <span className="text-white font-semibold">R {((learners - 500) * 1.5).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  <div className="py-2 flex justify-between items-center text-emerald-300 font-bold bg-emerald-950/20 px-2 rounded">
                    <span>Standard Monthly Total (ex VAT)</span>
                    <span>R {stdMonthlyExVat.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="py-2 flex justify-between items-center text-slate-400">
                    <span>VAT (15% statutory)</span>
                    <span>R {(stdMonthlyExVat * 0.15).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="py-2 flex justify-between items-center text-slate-300">
                    <span>Standard Monthly Total (incl VAT)</span>
                    <span className="text-white font-bold">R {stdMonthlyInclVat.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="py-2 flex justify-between items-center text-cyan-300 bg-cyan-950/20 px-2 rounded">
                    <span>Community / No-Fee Rate (50% Subsidized)</span>
                    <span className="font-bold">R {comMonthlyExVat.toLocaleString('en-ZA', { minimumFractionDigits: 2 })} / mo</span>
                  </div>
                </div>
              </div>

              {/* Crucial Required Disclaimer */}
              <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs leading-relaxed space-y-1.5 shadow-md">
                <div className="font-bold flex items-center gap-2 text-amber-300">
                  <AlertCircle size={16} />
                  <span>Important Cost Estimation Disclaimer</span>
                </div>
                <p>
                  Please note that this is an <b>estimated cost</b> calculated from the verified baseline rates in our business planning package. The actual final invoice amount depends on your school's selected model subscription (Claude 3.5 Sonnet vs Haiku vs Gemini), specialized curriculum modules, and real-time LLM API usage.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: COHORT SCALING & SENSITIVITY ================= */}
      {activeTab === 'cohort' && (
        <div className="space-y-6">
          {/* Executive Cohort Highlights */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="panel p-4 bg-[#091024]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] kick">BASELINE REVENUE (25 SCHOOLS)</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-[#E9EDF8] mt-1">
                {formatMoney(BASELINE_SCHOOLS * BASELINE_PRICE_PER_SCHOOL)}
                <span className="text-xs font-normal text-[#CBD5E1]"> / mo</span>
              </p>
              <span className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5 font-mono">
                <ArrowUpRight className="w-3 h-3" />
                ARR: {formatMoney(BASELINE_SCHOOLS * BASELINE_PRICE_PER_SCHOOL * 12)}
              </span>
            </div>

            <div className="panel p-4 bg-[#091024]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] kick">GROSS CONTRIBUTION MARGIN</span>
                <PieChart className="w-4 h-4 text-[#22D3EE]" />
              </div>
              <p className="text-2xl font-bold text-[#22D3EE] mt-1">65.8%</p>
              <span className="text-[10px] text-[#CBD5E1]">Unit cost R1,368 vs R4k revenue</span>
            </div>

            <div className="panel p-4 bg-[#091024]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] kick">PORTFOLIO BREAK-EVEN</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-emerald-400 mt-1">3 Schools</p>
              <span className="text-[10px] text-[#CBD5E1]">R2,926/mo unit contribution</span>
            </div>

            <div className="panel p-4 bg-[#091024]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] kick">FIXED CLOUD BASELINE (AWS)</span>
                <Server className="w-4 h-4 text-amber-300" />
              </div>
              <p className="text-2xl font-bold text-amber-300 mt-1">
                {currency === 'USD' ? `$${totalFixedAwsUsd}` : `R${totalFixedAwsZar.toLocaleString()}`}
              </p>
              <span className="text-[10px] text-[#CBD5E1]">Monthly af-south-1 Cape Town</span>
            </div>
          </div>

          {/* Embedded Full Portfolio Simulator */}
          <DynamicCostCalculator initialSchools={25} initialPrice={4000} />
        </div>
      )}

      {/* ================= TAB 3: AWS AF-SOUTH-1 INFRASTRUCTURE ================= */}
      {activeTab === 'aws' && (
        <div className="space-y-4">
          <div className="panel p-5 bg-[#091024] border border-slate-700/60">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-bold text-white text-base">AWS af-south-1 Cape Town Service Catalog</h3>
                <p className="text-xs text-slate-400">Strict POPIA Section 72 compliant in-region deployment</p>
              </div>
              <span className="chip border-emerald-500/40 text-emerald-300 font-mono text-xs">
                Total Fixed: {currency === 'USD' ? `$${totalFixedAwsUsd}/mo` : `R${totalFixedAwsZar.toLocaleString()}/mo`}
              </span>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="t text-xs">
                <thead>
                  <tr>
                    <th>Layer</th>
                    <th>AWS Service</th>
                    <th>Purpose in Infinite-AI</th>
                    <th>Sizing / Tier</th>
                    <th>Pricing Model</th>
                    <th className="text-right">Monthly (ZAR)</th>
                    <th className="text-right">Monthly (USD)</th>
                  </tr>
                </thead>
                <tbody>
                  {AWS_SERVICE_CATALOG.map((svc, idx) => (
                    <tr key={idx}>
                      <td className="mono text-cyan-300 font-bold">{svc.layer}</td>
                      <td className="font-bold text-white">{svc.service}</td>
                      <td className="text-slate-300">{svc.purpose}</td>
                      <td className="mono text-slate-400">{svc.sizing}</td>
                      <td className="text-slate-400">{svc.model}</td>
                      <td className="mono font-bold text-right text-emerald-400">R {svc.monthlyZar.toLocaleString()}</td>
                      <td className="mono font-bold text-right text-slate-200">${svc.monthlyUsd}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
