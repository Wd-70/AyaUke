import type { Metadata } from 'next';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

// MV 제작 도구(Google OAuth 앱 'AyaUke MV Tools')의 개인정보처리방침 — 동의 화면 '개인정보처리방침 링크'가 가리키는 곳.
// 팬사이트 전체가 아니라 이 도구가 YouTube 권한으로 하는 일만 다룬다(2026-12-09).
export const metadata: Metadata = {
  title: 'MV 도구 개인정보처리방침 | 아야 AyaUke',
  description: '아야 AyaUke 팬사이트의 MV 제작 도구(AyaUke MV Tools)가 YouTube 데이터를 어떻게 쓰는지 설명합니다.',
};

const EFFECTIVE = '2026년 12월 9일';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-[15px] leading-relaxed text-light-text/85 dark:text-dark-text/85">{children}</div>
    </section>
  );
}

export default function MvPrivacyPage() {
  return (
    <div className="min-h-screen bg-light-background text-light-text dark:bg-dark-background dark:text-dark-text">
      <Navigation />
      <main className="mx-auto max-w-2xl space-y-8 px-4 pb-16 pt-24 sm:px-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold">MV 도구 개인정보처리방침</h1>
          <p className="text-sm text-light-text/70 dark:text-dark-text/70">AyaUke MV Tools · 시행일 {EFFECTIVE}</p>
        </header>

        <Section title="이 도구는 무엇인가요">
          <p>
            AyaUke MV Tools는 아야 AyaUke 팬사이트(www.ayauke.com) 운영자가, 운영자 본인의 유튜브 채널 「아야 뮤비」에 올린
            팬메이드 뮤직비디오의 설정을 관리하려고 만든 개인용 도구입니다. 팬사이트 방문자가 로그인하거나 사용하는 서비스가 아니며,
            운영자 한 사람의 구글 계정으로만 동작합니다.
          </p>
        </Section>

        <Section title="접근하는 정보">
          <p>
            운영자가 직접 허용한 경우에 한해, Google의 YouTube Data API를 통해 운영자 본인 채널의 다음 정보에 접근합니다.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>채널 이름과 채널 ID(올바른 채널에 연결됐는지 확인하는 용도)</li>
            <li>그 채널에 올린 영상의 제목·설명·언어·번역(다른 언어 제목·설명)·썸네일·공개 상태·재생목록 정보</li>
          </ul>
          <p>다른 사람의 채널이나 시청자·구독자의 개인정보, 댓글, 시청 기록에는 접근하지 않습니다.</p>
        </Section>

        <Section title="사용 목적">
          <ul className="list-disc space-y-1 pl-5">
            <li>운영자 채널 영상의 제목·설명·언어·번역·썸네일을 설정하고, 설정이 제대로 들어갔는지 확인합니다.</li>
            <li>운영자가 결정한 경우 운영자 채널의 영상과 재생목록 항목을 정리(교체·삭제)합니다.</li>
          </ul>
          <p>그 밖의 목적(광고, 분석, 프로파일링 등)으로는 사용하지 않습니다.</p>
        </Section>

        <Section title="보관과 공유">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              인증 정보(토큰)는 운영자의 컴퓨터에만 저장되며, 팬사이트 서버나 다른 곳으로 보내지 않습니다.
            </li>
            <li>영상 설정 정보는 작업하는 동안에만 쓰고, 운영자가 남기는 백업 파일도 운영자의 컴퓨터에만 있습니다.</li>
            <li>어떤 정보도 제3자에게 판매하거나 제공하지 않습니다.</li>
          </ul>
          <p>
            이 도구가 Google API에서 받은 정보를 사용하고 다른 앱으로 옮기는 방식은{' '}
            <a
              className="underline underline-offset-2"
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google API 서비스 사용자 데이터 정책
            </a>
            의 제한적 사용(Limited Use) 요구사항을 따릅니다.
          </p>
        </Section>

        <Section title="권한 철회">
          <p>
            구글 계정의{' '}
            <a className="underline underline-offset-2" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
              타사 앱 및 서비스 연결
            </a>
            에서 언제든지 이 도구의 접근 권한을 없앨 수 있습니다. 권한을 없애면 저장된 토큰은 더 이상 쓸 수 없습니다.
          </p>
        </Section>

        <Section title="팬사이트 자체와의 관계">
          <p>
            이 문서는 MV 도구에만 해당합니다. 팬사이트의 치지직 로그인, 좋아요, 플레이리스트 같은 기능은 이 도구와 관계가 없으며
            YouTube 데이터를 쓰지 않습니다.
          </p>
        </Section>

        <Section title="바뀌는 경우">
          <p>내용이 바뀌면 이 페이지를 고치고 위의 시행일을 새로 적습니다.</p>
        </Section>

        <section lang="en" className="space-y-2 rounded-xl border border-light-primary/20 p-4 text-sm leading-relaxed dark:border-dark-primary/20">
          <h2 className="font-semibold">Summary (English)</h2>
          <p>
            AyaUke MV Tools is a personal tool used only by the operator of the AyaUke fan site to manage the operator&apos;s own
            YouTube channel. With the operator&apos;s consent it uses the YouTube Data API to read and update the titles,
            descriptions, languages, localizations, thumbnails, privacy status and playlist entries of videos on that channel. It
            does not access other users&apos; data. OAuth tokens and backups stay on the operator&apos;s computer; no data is sold or
            shared with third parties. Use of information received from Google APIs adheres to the Google API Services User Data
            Policy, including the Limited Use requirements. Access can be revoked at any time at
            myaccount.google.com/permissions.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
