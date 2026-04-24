import { useEffect, useState, useRef, useCallback, useReducer } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Spin, Flex, Typography, Button } from 'antd';
import { ArrowLeftOutlined, ArrowUpOutlined, CheckOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { useSystem } from '@/system';
import { fetchEditions, fetchEdition } from '@/diplomat/serverClient';
import type { Edition, EditionsList } from '@/models';

const { Text } = Typography;

const COOKIE_KEY = 'newsletter_active_date';
const COOKIE_DAYS = 90;

function setCookie(key: string, value: string) {
  const expires = new Date(Date.now() + COOKIE_DAYS * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${key}=${encodeURIComponent(value)};expires=${expires};path=/`;
}

function getCookie(key: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${key}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

interface State {
  editionsList: EditionsList | null;
  selectedEdition: Edition | null;
  selectedIndex: number;
  loading: boolean;
  loadingEdition: boolean;
}

type Action =
  | { type: 'EDITIONS_LOADED'; data: EditionsList; initialIndex: number }
  | { type: 'EDITIONS_FAILED' }
  | { type: 'EDITION_LOADING' }
  | { type: 'EDITION_LOADED'; edition: Edition }
  | { type: 'EDITION_FAILED' }
  | { type: 'SELECT_INDEX'; index: number };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'EDITIONS_LOADED':
      return { ...state, editionsList: action.data, selectedIndex: action.initialIndex, loading: false, loadingEdition: true };
    case 'EDITIONS_FAILED':
      return { ...state, loading: false };
    case 'EDITION_LOADING':
      return { ...state, loadingEdition: true };
    case 'EDITION_LOADED':
      return { ...state, selectedEdition: action.edition, loadingEdition: false };
    case 'EDITION_FAILED':
      return { ...state, loadingEdition: false };
    case 'SELECT_INDEX':
      return { ...state, selectedIndex: action.index, loadingEdition: true };
    default:
      return state;
  }
}

export default function NewsletterPage() {
  const { channelId } = useParams<{ channelId: string }>();
  const { serverClient } = useSystem();
  const { t } = useTranslation();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [state, dispatch] = useReducer(reducer, {
    editionsList: null,
    selectedEdition: null,
    selectedIndex: 0,
    loading: true,
    loadingEdition: false,
  });

  const [iframeHeight, setIframeHeight] = useState(800);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Load editions list
  useEffect(() => {
    if (!channelId) return;
    const controller = new AbortController();
    fetchEditions(channelId, serverClient, controller.signal)
      .then((data) => {
        const savedDate = getCookie(COOKIE_KEY);
        let idx = 0;
        if (savedDate) {
          const found = data.editions.findIndex((e) => e.generatedAt.startsWith(savedDate));
          if (found >= 0) idx = found;
        }
        dispatch({ type: 'EDITIONS_LOADED', data, initialIndex: idx });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error(err);
          dispatch({ type: 'EDITIONS_FAILED' });
        }
      });
    return () => controller.abort();
  }, [channelId, serverClient]);

  // Load selected edition's HTML
  useEffect(() => {
    if (!channelId || !state.editionsList || state.editionsList.editions.length === 0) return;
    const edition = state.editionsList.editions[state.selectedIndex];
    if (!edition) return;

    const controller = new AbortController();
    fetchEdition(channelId, edition.editionNumber, serverClient, controller.signal)
      .then((full) => {
        dispatch({ type: 'EDITION_LOADED', edition: full });
        setCookie(COOKIE_KEY, full.generatedAt.slice(0, 10));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error(err);
          dispatch({ type: 'EDITION_FAILED' });
        }
      });
    return () => controller.abort();
  }, [channelId, state.editionsList, state.selectedIndex, serverClient]);

  // Listen for iframe resize messages
  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (e.data?.type === 'resize' && typeof e.data.height === 'number') {
        setIframeHeight(e.data.height + 32);
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Back to top visibility
  useEffect(() => {
    function onScroll() {
      setShowBackToTop(window.scrollY > 400);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (state.loading) {
    return (
      <Flex justify="center" align="center" style={{ minHeight: '60vh' }}>
        <Spin size="large" />
      </Flex>
    );
  }

  if (!state.editionsList || state.editionsList.editions.length === 0) {
    return (
      <Flex vertical align="center" gap={16} style={{ padding: 48 }}>
        <Text type="secondary">{t('newsletter.noEditions')}</Text>
        <Link to="/">{t('newsletter.backToChannels')}</Link>
      </Flex>
    );
  }

  const channelName = state.editionsList.channel?.channelName || channelId || '';
  const ACRONYMS = new Set(['ai', 'api', 'ui', 'ux', 'ml', 'llm', 'mcp', 'nu', 'qa', 'ci', 'cd']);
  const displayName = channelName
    .replace(/^#/, '')
    .replace(/-/g, ' ')
    .split(' ')
    .map((w) => ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  // Inject resize script into HTML content
  const htmlWithResize = state.selectedEdition?.htmlContent
    ? state.selectedEdition.htmlContent.replace(
        '</body>',
        `<script>
          const ro = new ResizeObserver(() => {
            parent.postMessage({ type: 'resize', height: document.documentElement.scrollHeight }, '*');
          });
          ro.observe(document.documentElement);
          parent.postMessage({ type: 'resize', height: document.documentElement.scrollHeight }, '*');
        </script></body>`,
      )
    : '';

  return (
    <Flex vertical style={{ maxWidth: '100%' }}>
      {/* Masthead */}
      <div
        style={{
          background: '#1a1a1a',
          padding: '32px 24px 24px',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        <Link
          to="/"
          style={{
            position: 'absolute',
            left: 24,
            top: 24,
            color: 'rgba(255,255,255,0.6)',
            fontSize: 13,
          }}
        >
          <ArrowLeftOutlined /> {t('newsletter.backToChannels')}
        </Link>
        <h1
          style={{
            color: '#fff',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            fontSize: 32,
            fontWeight: 700,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {displayName}
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', margin: '8px 0 0', fontSize: 14 }}>
          Slack digest · {state.editionsList.channel?.channelDescription || t('newsletter.tagline')}
        </p>
        {state.selectedEdition && (
          <p style={{ color: 'rgba(255,255,255,0.4)', margin: '4px 0 0', fontSize: 12 }}>
            Edition #{state.selectedEdition.editionNumber} · {state.selectedEdition.itemCount} items
          </p>
        )}
      </div>

      {/* Date Picker */}
      <Flex
        gap={8}
        style={{
          padding: '16px 24px',
          overflowX: 'auto',
          justifyContent: 'center',
          flexWrap: 'nowrap',
        }}
      >
        {state.editionsList.editions.map((ed, i) => {
          const isActive = i === state.selectedIndex;
          const date = new Date(ed.generatedAt);
          const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          return (
            <button
              key={ed.editionNumber}
              aria-pressed={isActive}
              onClick={() => dispatch({ type: 'SELECT_INDEX', index: i })}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 20,
                border: isActive ? 'none' : '1px solid #e5e7eb',
                background: isActive ? '#8A05BE' : '#fff',
                color: isActive ? '#fff' : '#6b7280',
                fontWeight: isActive ? 600 : 400,
                fontSize: 14,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                outline: 'none',
                transition: 'all 0.15s',
              }}
              onFocus={(e) => {
                if (!isActive) e.currentTarget.style.outline = '2px solid #8A05BE';
              }}
              onBlur={(e) => {
                e.currentTarget.style.outline = 'none';
              }}
            >
              {label}
              {isActive && <CheckOutlined style={{ fontSize: 12 }} />}
            </button>
          );
        })}
      </Flex>

      {/* Newsletter Content */}
      {state.loadingEdition ? (
        <Flex justify="center" style={{ padding: 64 }}>
          <Spin size="large" />
        </Flex>
      ) : state.selectedEdition?.htmlContent ? (
        <iframe
          ref={iframeRef}
          srcDoc={htmlWithResize}
          title={`${displayName} newsletter`}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          style={{
            border: 'none',
            width: '100%',
            height: iframeHeight,
            display: 'block',
          }}
        />
      ) : null}

      {/* Back to Top */}
      {showBackToTop && (
        <Button
          type="primary"
          shape="circle"
          icon={<ArrowUpOutlined />}
          onClick={scrollToTop}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 999,
            width: 44,
            height: 44,
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          }}
          aria-label={t('newsletter.backToTop')}
        />
      )}
    </Flex>
  );
}
