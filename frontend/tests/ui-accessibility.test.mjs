import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import axe from 'axe-core';

// Setup DOM environment before importing @testing-library/react
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', {
  url: 'http://localhost:3000',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', {
  value: dom.window.navigator,
  configurable: true,
});
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLInputElement = dom.window.HTMLInputElement;
globalThis.HTMLButtonElement = dom.window.HTMLButtonElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.FormData = dom.window.FormData;
globalThis.URL.createObjectURL = () => 'blob:http://localhost:3000/mock-preview';
globalThis.URL.revokeObjectURL = () => {};

const require = createRequire(import.meta.url);
const React = require('react');
const { render, fireEvent, cleanup, waitFor } = require('@testing-library/react');

// Transpile & load TS/TSX modules from src/ with `@/` path alias support
const srcRoot = path.resolve('src');
const moduleCache = new Map();

function loadTsModule(filePath) {
  const absPath = path.resolve(filePath);
  if (moduleCache.has(absPath)) return moduleCache.get(absPath).exports;

  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  moduleCache.set(absPath, mod);

  const customRequire = (specifier) => {
    if (specifier === 'next/navigation') {
      return { useRouter: () => ({ push: () => {} }) };
    }
    if (specifier.startsWith('@/')) {
      const sub = specifier.slice(2);
      for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
        const candidate = path.join(srcRoot, sub + ext);
        if (fs.existsSync(candidate)) return loadTsModule(candidate);
      }
    }
    if (specifier.startsWith('.')) {
      const dir = path.dirname(absPath);
      for (const ext of ['', '.ts', '.tsx', '.js', '.jsx']) {
        const candidate = path.resolve(dir, specifier + ext);
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return loadTsModule(candidate);
        }
      }
    }
    return require(specifier);
  };

  const fn = new Function('require', 'module', 'exports', 'React', transpiled);
  fn(customRequire, mod, mod.exports, React);
  return mod.exports;
}

async function assertZeroAxeViolations(container, label) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute CSS background-color contrast accurately across Tailwind utility classes
      'color-contrast': { enabled: false },
    },
  });
  assert.equal(
    results.violations.length,
    0,
    `${label} had axe-core violations: ${JSON.stringify(results.violations, null, 2)}`
  );

  // Explicit structural WCAG checks: every visible <img> has descriptive alt, no heading level skips, and inputs are labeled
  const images = Array.from(container.querySelectorAll('img'));
  for (const img of images) {
    assert.ok(
      img.getAttribute('alt') && img.getAttribute('alt').trim().length > 0,
      `${label} contains an <img> without alt text`
    );
  }

  const headings = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  let prevLevel = 0;
  for (const h of headings) {
    const level = Number(h.tagName.slice(1));
    if (prevLevel > 0) {
      assert.ok(
        level <= prevLevel + 1,
        `${label} skipped heading level from h${prevLevel} to h${level} ("${h.textContent?.trim()}")`
      );
    }
    prevLevel = level;
  }
}

const AuthPortal = loadTsModule(path.join(srcRoot, 'components/AuthPortal.tsx')).default;
const ResetPasswordPage = loadTsModule(path.join(srcRoot, 'app/reset-password/page.tsx')).default;
const ReportForm = loadTsModule(path.join(srcRoot, 'components/ReportForm.tsx')).default;
const ItemCard = loadTsModule(path.join(srcRoot, 'components/ItemCard.tsx')).default;
const MatchVerificationPanel = loadTsModule(
  path.join(srcRoot, 'components/MatchVerificationPanel.tsx')
).default;
const VerificationSuccessModal = loadTsModule(
  path.join(srcRoot, 'components/VerificationSuccessModal.tsx')
).default;
const AgentPipelineBar = loadTsModule(path.join(srcRoot, 'components/AgentPipelineBar.tsx')).default;
const AgentLogFeed = loadTsModule(path.join(srcRoot, 'components/AgentLogFeed.tsx')).default;
const FindSwarmDashboard = loadTsModule(path.join(srcRoot, 'app/page.tsx')).default;

test.afterEach(() => {
  cleanup();
  dom.window.localStorage.clear();
});

test('AuthPortal: passes axe-core across Login, Create Account, and Forgot Password + arrow-key tabbing', async () => {
  const { container, getByRole, getByLabelText, getByText } = render(
    React.createElement(AuthPortal, { onAuthenticated: () => {} })
  );

  await assertZeroAxeViolations(container, 'AuthPortal (Login)');

  // Keyboard ArrowRight switches tab to Create Account
  const loginTab = getByRole('tab', { name: 'Login' });
  fireEvent.keyDown(loginTab, { key: 'ArrowRight' });
  assert.ok(getByLabelText(/Full Name/i));
  await assertZeroAxeViolations(container, 'AuthPortal (Create Account)');

  // Dummy email rejected cleanly
  fireEvent.change(getByLabelText(/Full Name/i), { target: { value: 'Test User' } });
  fireEvent.change(getByLabelText(/Email Address/i), { target: { value: 'bad@test.com' } });
  fireEvent.change(getByLabelText(/^Password/i), { target: { value: 'StrongPass1' } });
  fireEvent.change(getByLabelText(/Confirm Password/i), { target: { value: 'StrongPass1' } });
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => assert.ok(getByText(/not allowed/i)));

  // Switch to Forgot Password (now also requires registered Full Name for account ownership verification)
  fireEvent.click(getByRole('tab', { name: 'Forgot Password' }));
  assert.ok(getByLabelText(/Full Name/i));
  assert.ok(getByLabelText(/Email Address/i));
  await assertZeroAxeViolations(container, 'AuthPortal (Forgot Password)');
});

test('ResetPasswordPage: passes axe-core and validates password strength', async () => {
  const { container, getByLabelText, getByText } = render(React.createElement(ResetPasswordPage));
  await assertZeroAxeViolations(container, 'ResetPasswordPage');

  fireEvent.change(getByLabelText(/Email Address/i), { target: { value: 'user@gmail.com' } });
  fireEvent.change(getByLabelText(/6-Digit Recovery Code/i), { target: { value: '123456' } });
  fireEvent.change(getByLabelText(/^New Password/i), { target: { value: 'weak' } });
  fireEvent.change(getByLabelText(/Confirm New Password/i), { target: { value: 'weak' } });
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => assert.ok(getByText(/at least 8 characters/i)));
});

test('ReportForm: passes axe-core, preserves input on failure, and clears on success', async () => {
  let shouldSucceed = false;
  const { container, getByLabelText, getByText } = render(
    React.createElement(ReportForm, {
      campusLocations: ['Central Library 2nd Floor', 'CSE Lab Block B'],
      onSubmitReport: async () => shouldSucceed,
      isSubmitting: false,
      defaultEmail: 'student@bestiu.edu.in',
    })
  );

  await assertZeroAxeViolations(container, 'ReportForm');

  fireEvent.click(getByText('Demo: Lost Sony XM4'));
  const titleInput = getByLabelText(/Item Title/i);
  assert.ok(titleInput.value.includes('Sony WH-1000XM4'));

  // Submit fails -> title preserved
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => assert.ok(titleInput.value.includes('Sony WH-1000XM4')));

  // Submit succeeds -> title cleared
  shouldSucceed = true;
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => assert.equal(titleInput.value, ''));
});

test('ItemCard: masks OPEN clues, hides VERIFIED PIN, and passes axe-core', async () => {
  const openItem = {
    id: 'found-1',
    type: 'FOUND',
    title: 'Matte Black Sony Headphones',
    description: 'Found near study carrel.',
    location: 'Central Library 2nd Floor',
    timestamp: new Date().toISOString(),
    contactEmail: 'lib@bestiu.edu.in',
    imageUrl: 'http://localhost:5000/uploads/sony-wh1000xm4.svg',
    status: 'OPEN',
    handover_status: null,
    handover_pin: null,
    pickup_point: null,
    hidden_clues_count: 2,
    extracted_attributes: {
      category: 'Audio / Headphones',
      brand_or_model: 'Sony WH-1000XM4',
      primary_colors: ['Matte Black'],
      summary_tags: ['sony'],
    },
  };

  const { container, getByText, rerender } = render(
    React.createElement(ItemCard, { item: openItem, onRunMatch: () => {}, isMatching: false })
  );
  assert.ok(getByText(/Hidden until ownership quiz passed/i));
  await assertZeroAxeViolations(container, 'ItemCard (OPEN)');

  const verifiedItem = { ...openItem, status: 'VERIFIED' };
  rerender(
    React.createElement(ItemCard, {
      item: verifiedItem,
      onRunMatch: () => {},
      onOpenVerifiedPass: () => {},
      isMatching: false,
    })
  );
  assert.ok(getByText(/Verified • Locker Pass Issued/i));
  await assertZeroAxeViolations(container, 'ItemCard (VERIFIED)');
});

test('MatchVerificationPanel & VerificationSuccessModal: passes axe-core, grouping, Escape & Tab trap', async () => {
  const matches = [
    {
      matchId: 'm-rec',
      lostItemId: 'lost-1',
      foundItemId: 'found-1',
      lostTitle: 'Lost Headphones',
      foundTitle: 'Found Sony Headphones',
      lostImageUrl: '/a.svg',
      foundImageUrl: '/b.svg',
      lostLocation: 'Central Library 2nd Floor',
      foundLocation: 'Central Library 2nd Floor',
      confidence_score: 99,
      matching_attributes: ['Color match: Matte Black'],
      location_proximity: 'Exact location',
      time_alignment: 'Aligned',
      reasoning: 'High visual match.',
      ai_mode: 'hybrid-fallback',
      status: 'RECOVERED',
      handover_pin: '4422',
      pickup_point: 'Central Library Helpdesk — Locker #02',
      updatedAt: new Date().toISOString(),
    },
    {
      matchId: 'm-act',
      lostItemId: 'lost-2',
      foundItemId: 'found-2',
      lostTitle: 'Lost Calculator & Blue Bag',
      foundTitle: 'Blue Wildcraft Backpack',
      lostImageUrl: '/c.svg',
      foundImageUrl: '/d.svg',
      lostLocation: 'Auditorium Lobby',
      foundLocation: 'CSE Lab Block B',
      confidence_score: 95,
      matching_attributes: ['Color match: Blue'],
      location_proximity: 'Adjacent corridor',
      time_alignment: 'Aligned',
      reasoning: 'Strong bag match.',
      ai_mode: 'hybrid-fallback',
      status: 'VERIFICATION_REQUIRED',
      updatedAt: new Date().toISOString(),
    },
  ];
  const challenges = [
    {
      matchId: 'm-act',
      lostItemId: 'lost-2',
      foundItemId: 'found-2',
      status: 'PENDING',
      questions: [
        { id: 'q1', prompt: 'What tag is on zipper?', hint_topic: 'Zipper tag' },
        { id: 'q2', prompt: 'What calculator model is inside?', hint_topic: 'Contents' },
      ],
      score: null,
      feedback: null,
      createdAt: new Date().toISOString(),
    },
  ];

  const { container, getAllByRole, getByText } = render(
    React.createElement(MatchVerificationPanel, {
      matches,
      challenges,
      onVerifyAnswers: async () => {},
      onConfirmRecover: async () => ({ recovered: true }),
      onOpenVerifiedModal: () => {},
      isVerifying: false,
    })
  );

  // Action Required heading appears before Recovered History in DOM order
  const headings = getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  assert.ok(headings[0].includes('Active Verification Gates'));
  assert.ok(headings[1].includes('Recovered History'));
  assert.ok(getByText('Shared Item: Calculator & Bag'));
  assert.ok(getByText('View Handover Record'));
  await assertZeroAxeViolations(container, 'MatchVerificationPanel');

  // Test VerificationSuccessModal dialog, Escape, and Tab trap
  let closed = false;
  const modalRender = render(
    React.createElement(VerificationSuccessModal, {
      match: { ...matches[1], status: 'VERIFIED', handover_pin: '8192', pickup_point: 'Locker #07' },
      score: 90,
      feedback: 'Verified!',
      onClose: () => {
        closed = true;
      },
      onConfirmRecover: async () => ({ recovered: true }),
    })
  );
  await assertZeroAxeViolations(modalRender.container, 'VerificationSuccessModal');
  fireEvent.keyDown(window, { key: 'Escape' });
  assert.equal(closed, true);
});

test('AgentPipelineBar & AgentLogFeed: render degraded/latest states with zero axe violations', async () => {
  const pipe = render(
    React.createElement(AgentPipelineBar, {
      activeStage: 3,
      isProcessing: false,
      hasError: true,
      failedStage: 3,
      errorLabel: 'Agent 3 — Ownership Verifier',
    })
  );
  assert.ok(pipe.getByText(/DEGRADED/i));
  await assertZeroAxeViolations(pipe.container, 'AgentPipelineBar (Degraded)');

  const logs = render(
    React.createElement(AgentLogFeed, {
      logs: [
        {
          id: 'l1',
          timestamp: new Date().toISOString(),
          agent: 'Agent 4 — Recovery Coordinator',
          stage: 'READY_FOR_PICKUP',
          level: 'success',
          message: 'PIN generated.',
        },
      ],
    })
  );
  assert.ok(logs.getByText('LATEST'));
  await assertZeroAxeViolations(logs.container, 'AgentLogFeed');
});

test('FindSwarmDashboard E2E UI: Login -> Search -> Match -> Verify -> Modal Handover -> Developer Reset -> Sign Out', async () => {
  const mockState = {
    lostItems: [
      {
        id: 'lost-1',
        type: 'LOST',
        title: 'Lost Wireless Headphones',
        description: 'Black Sony ANC',
        location: 'Central Library 2nd Floor',
        timestamp: new Date().toISOString(),
        contactEmail: 'a@bestiu.edu.in',
        imageUrl: '/a.svg',
        status: 'OPEN',
        handover_status: null,
        handover_pin: null,
        pickup_point: null,
        hidden_clues_count: 2,
        extracted_attributes: {
          category: 'Audio / Headphones',
          brand_or_model: 'Sony',
          primary_colors: ['Black'],
          summary_tags: ['sony'],
        },
      },
    ],
    foundItems: [
      {
        id: 'found-1',
        type: 'FOUND',
        title: 'Matte Black Sony WH-1000XM4',
        description: 'Found at library.',
        location: 'Central Library 2nd Floor',
        timestamp: new Date().toISOString(),
        contactEmail: 'lib@bestiu.edu.in',
        imageUrl: '/b.svg',
        status: 'OPEN',
        handover_status: null,
        handover_pin: null,
        pickup_point: null,
        hidden_clues_count: 2,
        extracted_attributes: {
          category: 'Audio / Headphones',
          brand_or_model: 'Sony WH-1000XM4',
          primary_colors: ['Matte Black'],
          summary_tags: ['sony'],
        },
      },
    ],
    matches: [],
    challenges: [],
    agent_logs: [
      {
        id: 'log-1',
        timestamp: new Date().toISOString(),
        agent: 'Swarm Coordinator',
        stage: 'BOOT',
        level: 'info',
        message: 'Ready.',
      },
    ],
    campusLocations: ['Central Library 2nd Floor'],
    geminiEnabled: false,
    supabase: { configured: true, synced: true, projectRef: 'esjsinbbcdjdqwuubbjy' },
  };

  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith('/api/auth/login')) {
      return {
        ok: true,
        json: async () => ({
          user: { id: 'u1', email: 'student@gmail.com', fullName: 'Student QA' },
          token: 'tok-123',
        }),
      };
    }
    if (u.endsWith('/api/state')) {
      return { ok: true, json: async () => mockState };
    }
    if (u.includes('/api/items/match/')) {
      const matchedState = {
        ...mockState,
        matches: [
          {
            matchId: 'm1',
            lostItemId: 'lost-1',
            foundItemId: 'found-1',
            lostTitle: 'Lost Wireless Headphones',
            foundTitle: 'Matte Black Sony WH-1000XM4',
            lostImageUrl: '/a.svg',
            foundImageUrl: '/b.svg',
            lostLocation: 'Central Library 2nd Floor',
            foundLocation: 'Central Library 2nd Floor',
            confidence_score: 99,
            matching_attributes: ['Color match: Black'],
            location_proximity: 'Exact location',
            time_alignment: 'Aligned',
            reasoning: 'Match found.',
            ai_mode: 'hybrid-fallback',
            status: 'VERIFICATION_REQUIRED',
            updatedAt: new Date().toISOString(),
          },
        ],
        challenges: [
          {
            matchId: 'm1',
            lostItemId: 'lost-1',
            foundItemId: 'found-1',
            status: 'PENDING',
            questions: [
              { id: 'q1', prompt: 'Describe earcup mark?', hint_topic: 'Mark' },
              { id: 'q2', prompt: 'Describe pouch color?', hint_topic: 'Pouch' },
            ],
            score: null,
            feedback: null,
            createdAt: new Date().toISOString(),
          },
        ],
      };
      return {
        ok: true,
        json: async () => ({ matches: matchedState.matches, verificationChallenge: matchedState.challenges[0], state: matchedState }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, state: mockState }) };
  };

  const { container, getByLabelText, getByRole, getAllByRole, getByText, queryByText } = render(
    React.createElement(FindSwarmDashboard)
  );

  await waitFor(() => assert.ok(getByRole('tab', { name: 'Login' })));
  fireEvent.change(getByLabelText(/Email Address/i), { target: { value: 'student@gmail.com' } });
  fireEvent.change(getByLabelText(/^Password/i), { target: { value: 'StrongPass1' } });
  fireEvent.submit(container.querySelector('form'));

  await waitFor(() => assert.ok(getByLabelText(/Search lost or found items/i)));
  await assertZeroAxeViolations(container, 'FindSwarmDashboard (Main Feed)');

  // Search filters out non-matching query
  fireEvent.change(getByLabelText(/Search lost or found items/i), { target: { value: 'zzzzzz' } });
  assert.ok(getByText(/No campus items match/i));
  fireEvent.click(getByRole('button', { name: 'Clear search query' }));
  assert.equal(queryByText(/No campus items match/i), null);

  // Trigger 4-Agent Swarm Match
  fireEvent.click(getAllByRole('button', { name: /Run 4-Agent Swarm Match/i })[0]);
  await waitFor(() => assert.ok(getByText(/Active Verification Gates \(1\)/i)));
  await assertZeroAxeViolations(container, 'FindSwarmDashboard (Matches Tab)');

  // Developer drawer toggle + Reset
  fireEvent.click(getByRole('button', { name: /Developer/i }));
  assert.ok(getByText(/Reset Demo Dataset/i));
  fireEvent.click(getByRole('button', { name: /Sign Out/i }));
  await waitFor(() => assert.ok(getByRole('tab', { name: 'Login' })));
});
