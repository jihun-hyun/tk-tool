// inject.js - 티켓링크 예매 자동화 메인 스크립트 v5.1 (requestAnimationFrame 기반 정밀 타이머)
(async function() {
  // 중복 실행 방지
  if (window._tkToolInitialized) return;
  window._tkToolInitialized = true;

  // clubTeamGame XHR 응답 캐시 - facility 구단 페이지용
  window._tkClubTeamGameCache = window._tkClubTeamGameCache || null;
  (function() {
    var origOpen = XMLHttpRequest.prototype.open;
    var origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
      this._tk_url = String(url);
      return origOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function() {
      var self = this;
      this.addEventListener('load', function() {
        if (self._tk_url && self._tk_url.indexOf('clubTeamGame') !== -1 && self.status === 200) {
          try {
            var data = JSON.parse(self.responseText);
            if (data && data.data) {
              window._tkClubTeamGameCache = data.data;
              console.log('[TK Tool] clubTeamGame 캐시 저장:', data.data.length, '개');
            }
          } catch(e) {}
        }
      });
      return origSend.apply(this, arguments);
    };
  })();
  
  // 사용자 타입 확인 (항상 premium으로 설정)
  const scriptElement = document.getElementById('tk-inject-script');
  const userType = scriptElement?.dataset?.userType || 'premium';  // 기본값 premium
  
  console.log('[TK Tool] 도구 시작 - 타입:', userType);
  
  // 권한 확인 함수 (항상 true 반환)
  const hasPremiumAccess = () => true;
  
  // 제거 메시지 수신 
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'REMOVE_TK_TOOL') {
      // 도구 제거
      console.log('[TK Tool] REMOVE_TK_TOOL 메시지 수신 - 도구 완전 제거');
      if (window._serverClockTimer) {
        window._serverClockRunning = false;
      }
      if (document.getElementById('_tkFloatingBtn')) {
        document.getElementById('_tkFloatingBtn').remove();
      }
      if (document.getElementById('_tkPanel')) {
        document.getElementById('_tkPanel').remove();
      }
      if (document.getElementById('_tkTimerPopup')) {
        document.getElementById('_tkTimerPopup').remove();
      }
      
      // 원래 함수 복원
      if (window._originalOpen) {
        window.open = window._originalOpen;
      }
      
      // 초기화 플래그 제거
      window._tkToolInitialized = false;
      window._activeTimer = false;
    } else if (event.data && event.data.type === 'STOP_TIMER') {
      // 타이머 즉시 중지
      console.log('[TK Tool] STOP_TIMER 메시지 수신 - 타이머 중지');
      if (window._activeTimer) {
        window._activeTimer = false;
        if (document.getElementById('_tkTimerPopup')) {
          document.getElementById('_tkTimerPopup').remove();
        }
        console.log('[TK Tool] 타이머 중지 완료');
      }
    } else if (event.data && event.data.type === 'STOP_MONITORING') {
      // 모니터링 중지 (타이머 중지와 동일하게 처리)
      console.log('[TK Tool] STOP_MONITORING 메시지 수신 - 모니터링 중지');
      if (window._activeTimer) {
        window._activeTimer = false;
        if (document.getElementById('_tkTimerPopup')) {
          document.getElementById('_tkTimerPopup').remove();
        }
        console.log('[TK Tool] 모니터링 중지 완료');
      }
    } else if (event.data && event.data.type === 'REMOVE_IP_TOOL') {
      // IP 도구 제거 (REMOVE_TK_TOOL과 동일하게 처리)
      console.log('[TK Tool] REMOVE_IP_TOOL 메시지 수신 - 도구 완전 제거');
      if (window._serverClockTimer) {
        window._serverClockRunning = false;
      }
      if (document.getElementById('_tkFloatingBtn')) {
        document.getElementById('_tkFloatingBtn').remove();
      }
      if (document.getElementById('_tkPanel')) {
        document.getElementById('_tkPanel').remove();
      }
      if (document.getElementById('_tkTimerPopup')) {
        document.getElementById('_tkTimerPopup').remove();
      }
      
      // 원래 함수 복원
      if (window._originalOpen) {
        window.open = window._originalOpen;
      }
      
      // 초기화 플래그 제거
      window._tkToolInitialized = false;
      window._activeTimer = false;
      console.log('[TK Tool] 도구 제거 완료');
    }
  });

  // 기존 인스턴스 정리
  if (window._serverClockTimer) {
    window._serverClockRunning = false;
  }
  if (window._timerSessionCheckInterval) {
    clearInterval(window._timerSessionCheckInterval);
    window._timerSessionCheckInterval = null;
  }
  if (document.getElementById('_tkFloatingBtn')) {
    document.getElementById('_tkFloatingBtn').remove();
  }
  if (document.getElementById('_tkPanel')) {
    document.getElementById('_tkPanel').remove();
  }
  window._activeTimer = false;

  // 설정값
  let timingMargin = 0; // 타이밍 마진 (ms)
  let isPanelOpen = false;
  
  // 모드 설정 (일반/구단/모바일/구단모바일)
  window.NORMAL_MODE = true;  // 기본값
  window.FACILITY_MODE = false;
  window.MOBILE_MODE = false;
  window.FACILITY_MOBILE_MODE = false;

  // 반응형 크기 계산 함수
  const getResponsiveSize = () => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // 모바일 기기 감지
    if (isMobileDevice || viewportWidth <= 768) {
      return {
        panelWidth: Math.min(viewportWidth - 30, 350),
        panelMaxHeight: Math.min(viewportHeight * 0.7, 700),
        panelBottom: '20px',
        panelRight: '15px',
        floatingBtnSize: viewportWidth <= 400 ? '50px' : '60px',
        floatingBtnBottom: '20px',
        floatingBtnRight: '20px',
        fontSize: viewportWidth <= 400 ? '0.9' : '1',
        padding: viewportWidth <= 400 ? '15px' : '20px'
      };
    }
    
    // 데스크톱
    return {
      panelWidth: 350,
      panelMaxHeight: 700,
      panelBottom: '100px',
      panelRight: '30px',
      floatingBtnSize: '60px',
      floatingBtnBottom: '30px',
      floatingBtnRight: '30px',
      fontSize: '1',
      padding: '20px'
    };
  };

  // 쿠키 관리 함수
  const getCookie = (name) => {
    const value = '; ' + document.cookie;
    const parts = value.split('; ' + name + '=');
    if (parts.length === 2) {
      return parts.pop().split(';').shift();
    }
    return null;
  };

  const setCookie = (name, value, days = 30) => {
    const expires = new Date(Date.now() + days * 86400000).toUTCString();
    document.cookie = `${name}=${value}; expires=${expires}; path=/`;
  };

  // 리다이렉트 URL 생성 (구단/구단모바일 추가)
  const getRedirectUrl = (productId, scheduleId) => {
    let baseUrl;
    if (window.FACILITY_MOBILE_MODE) {
      baseUrl = 'https://facility-m.ticketlink.co.kr';
    } else if (window.FACILITY_MODE) {
      baseUrl = 'https://facility.ticketlink.co.kr';
    } else if (window.MOBILE_MODE) {
      baseUrl = 'https://m.ticketlink.co.kr';
    } else {
      baseUrl = 'https://www.ticketlink.co.kr';
    }
    return `${baseUrl}/reserve/product/${productId}?scheduleId=${scheduleId}`;
  };

  // 리다이렉트 설정 함수
  const setupRedirect = (productId, scheduleId, label) => {
    // window.open 오버라이드
    if (!window._originalOpen) {
      window._originalOpen = window.open;
    }

    // window.open 리다이렉트
    window.open = function(url, target, features) {
      const redirectUrl = getRedirectUrl(productId, scheduleId);
      return window._originalOpen.call(this, redirectUrl, target || '_blank', features);
    };

    // 예매 관련 링크 리다이렉트
    document.querySelectorAll('a[href*="reserve"], a[href*="booking"]').forEach(link => {
      const originalHref = link.href;
      link.addEventListener('click', function(e) {
        e.preventDefault();
        window._originalOpen.call(this, getRedirectUrl(productId, scheduleId), '_blank');
        return false;
      });
    });
  };

  // 리다이렉트 해제 함수
  const clearRedirect = () => {
    setCookie('tk_redirect_data', '', -1);
    const pidEl = document.getElementById('_tkManualPid');
    const sidEl = document.getElementById('_tkManualSid');
    if (pidEl) pidEl.value = '';
    if (sidEl) sidEl.value = '';

    if (window._originalOpen) {
      window.open = window._originalOpen;
    }

    setTimeout(() => {
      location.reload();
    }, 100);
  };

  // 타이머 시작 함수
  const startTimer = () => {
    if (window._activeTimer) return;

    const parsedData = getActiveRedirectData();
    if (!parsedData) {
      return;
    }

    const { pid: productId, sid: scheduleId, label } = parsedData;
    
    // UI에서 시간과 마진값 가져오기
    const hours = parseInt(document.getElementById('_tkHour').value || 0);
    const minutes = parseInt(document.getElementById('_tkMinute').value || 0);
    const seconds = parseInt(document.getElementById('_tkSecond').value || 0);
    const milliseconds = parseInt(document.getElementById('_tkMillisecond').value || 0);
    const customMargin = useServerTime ? 0 : parseInt(document.getElementById('_tkMarginInput').value || 0);
    
    if (!document.getElementById('_tkHour').value) {
      document.getElementById('_tkHour').focus();
      return;
    }
    
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || 
        seconds < 0 || seconds > 59 || milliseconds < 0 || milliseconds > 999) {
      return;
    }
    
    window._activeTimer = true;

    // 패널 숨기기
    if (isPanelOpen) {
      togglePanel();
    }

    // 타이머 실행 시간 계산
    let currentTime, targetTime;
    
    if (useServerTime) {
      // 서버시간 기준
      currentTime = new Date(Date.now() + ticketlinkServerTimeOffset);
      targetTime = new Date(
        currentTime.getFullYear(),
        currentTime.getMonth(),
        currentTime.getDate(),
        hours,
        minutes,
        seconds,
        milliseconds
      );
    } else {
      // PC시간 기준 (기존 방식)
      currentTime = new Date(serverTime + (performance.now() - performanceStart));
      targetTime = new Date(
        currentTime.getFullYear(),
        currentTime.getMonth(),
        currentTime.getDate(),
        hours,
        minutes,
        seconds,
        milliseconds
      );
    }
    
    // 과거 시간인지 확인
    if (targetTime <= currentTime) {
      targetTime.setDate(targetTime.getDate() + 1);  // 다음 날로 설정
    }

    // 모드 텍스트
    const modeText = window.FACILITY_MOBILE_MODE ? ' | 구단모바일' :
                     window.FACILITY_MODE ? ' | 구단' :
                     window.MOBILE_MODE ? ' | 모바일' : ' | 일반';
    
    // 시간 기준 텍스트
    const timeBaseText = useServerTime ? '🌐 서버시간' : '🖥️ PC시간';
    const timeBaseColor = useServerTime ? '#10b981' : '#3b82f6';
    
    // 반응형 크기 가져오기
    const sizes = getResponsiveSize();

    // 타이머 팝업 생성
    const timerPopup = document.createElement('div');
    timerPopup.id = '_tkTimerPopup';
    timerPopup.innerHTML = `
      <div style="font-size: ${sizes.fontSize === '0.9' ? '20px' : '24px'}; font-weight: bold; margin-bottom: 8px;">
        ${String(targetTime.getHours()).padStart(2, '0')}:${String(targetTime.getMinutes()).padStart(2, '0')}:${String(targetTime.getSeconds()).padStart(2, '0')}:${String(targetTime.getMilliseconds()).padStart(3, '0')}
      </div>
      <div style="font-size: ${sizes.fontSize === '0.9' ? '11px' : '12px'}; color: ${timeBaseColor}; font-weight: 700; margin-bottom: 4px;">
        ${timeBaseText} 기준
      </div>
      ${!useServerTime ? `<div style="font-size: ${sizes.fontSize === '0.9' ? '11px' : '12px'}; opacity: 0.8; margin-bottom: 4px;">
        MARGIN: ${customMargin < 0 ? '' : '+'}${customMargin}ms (${customMargin < 0 ? '빠르게' : customMargin > 0 ? '느리게' : '정시'})
      </div>` : ''}
      <div style="font-size: ${sizes.fontSize === '0.9' ? '11px' : '12px'}; color: #3b82f6; font-weight: 600; margin-bottom: 4px;">${modeText}</div>
      <div style="font-size: ${sizes.fontSize === '0.9' ? '10px' : '11px'}; opacity: 0.7; margin-bottom: 12px;">${label}</div>
      <button id="_tkCancelTimer" style="
        padding: 8px 16px;
        background: #ef4444;
        color: white;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-size: ${sizes.fontSize === '0.9' ? '13px' : '14px'};
        font-weight: 600;
        width: 100%;
      ">타이머 취소</button>
    `;
    Object.assign(timerPopup.style, {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      background: 'white',
      padding: sizes.fontSize === '0.9' ? '20px' : '24px',
      borderRadius: '16px',
      fontSize: '14px',
      zIndex: 99999,
      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      textAlign: 'center',
      minWidth: sizes.fontSize === '0.9' ? '220px' : '250px'
    });
    document.body.appendChild(timerPopup);

    // 취소 버튼 이벤트
    document.getElementById('_tkCancelTimer').onclick = () => {
      console.log('[TK Tool] 타이머 수동 취소');
      if (window._tkLogs) {
        const d = new Date();
        const pad = (n, l = 2) => String(n).padStart(l, '0');
        const t = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
        window._tkLogs.push(`[${t}] 타이머 수동 취소`);
        // 로그는 수동 저장 버튼으로만 저장
      }
      window._activeTimer = false;
      if (precisionInterval) { clearInterval(precisionInterval); precisionInterval = null; }
      if (document.getElementById('_tkTimerPopup')) {
        document.getElementById('_tkTimerPopup').remove();
      }
    };

    // 현재 시간 계산 함수
    const getNow = () => useServerTime
      ? Date.now() + ticketlinkServerTimeOffset
      : serverTime + (performance.now() - performanceStart);

    // 로그 기록 함수 (컴퓨터 시간 기준)
    const pcNow = () => {
      const d = new Date();
      const pad = (n, l = 2) => String(n).padStart(l, '0');
      return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
    };
    if (!window._tkLogs) window._tkLogs = [];
    const tkLog = (msg) => {
      const entry = `[${pcNow()}] ${msg}`;
      window._tkLogs.push(entry);
      console.log('[TK Tool]', entry);
    };

    // 로그 자동 저장 함수
    const saveLogsToFile = () => {
      if (!window._tkLogs || window._tkLogs.length === 0) return;
      const text = window._tkLogs.join('\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      const pad = (n, l = 2) => String(n).padStart(l, '0');
      a.download = `tktool_${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.txt`;
      a.href = url;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    tkLog(`타이머 시작 - 목표: ${String(targetTime.getHours()).padStart(2,'0')}:${String(targetTime.getMinutes()).padStart(2,'0')}:${String(targetTime.getSeconds()).padStart(2,'0')}.${String(targetTime.getMilliseconds()).padStart(3,'0')} | 기준: ${useServerTime ? '서버시간' : 'PC시간'} | 마진: ${customMargin}ms`);

    // 카운트다운 UI 업데이트
    const updateUI = (timeRemaining) => {
      if (!timerPopup || !timerPopup.firstElementChild || timeRemaining < 0) return;
      const totalSeconds = Math.floor(timeRemaining / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const remainingMs = Math.floor(timeRemaining % 1000);
      const fontSize = sizes.fontSize === '0.9' ? '16px' : '18px';
      timerPopup.firstElementChild.innerHTML = `
        ${String(targetTime.getHours()).padStart(2, '0')}:${String(targetTime.getMinutes()).padStart(2, '0')}:${String(targetTime.getSeconds()).padStart(2, '0')}:${String(targetTime.getMilliseconds()).padStart(3, '0')}
        <div style="font-size: ${fontSize}; color: ${totalSeconds <= 10 ? '#ef4444' : '#10b981'}; margin-top: 8px;">
          ${totalSeconds <= 10 ? '🔴' : '⏳'} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(remainingMs).padStart(3, '0')}
        </div>
      `;
    };

    // 실행 (setTimeout 없이 즉시)
    const fire = () => {
      if (!window._activeTimer) return;
      tkLog(`실행! - window.open 호출 | URL: ${getRedirectUrl(productId, scheduleId)}`);
      window.open(getRedirectUrl(productId, scheduleId), '_blank');
      if (document.getElementById('_tkTimerPopup')) {
        document.getElementById('_tkTimerPopup').remove();
      }
      window._activeTimer = false;
      // 로그는 수동 저장 버튼으로만 저장
    };

    // 정밀 인터벌 핸들러
    let precisionInterval = null;

    // rAF 루프 (100ms 전까지 카운트다운 표시)
    const executeTimer = () => {
      if (!window._activeTimer) return;
      const timeRemaining = targetTime.getTime() - customMargin - getNow();
      updateUI(timeRemaining + customMargin);

      if (timeRemaining <= 300) {
        // 100ms 전: 1ms 정밀 폴링으로 전환
        if (!precisionInterval) {
          tkLog(`정밀 폴링 시작 (잔여: ${timeRemaining.toFixed(1)}ms | setInterval 1ms 전환)`);
          precisionInterval = setInterval(() => {
            if (!window._activeTimer) { clearInterval(precisionInterval); return; }
            // setInterval 실제 지연(4~5ms) 보정: 10ms 앞당겨서 실행
            if (targetTime.getTime() - customMargin - getNow() <= 70) {
              clearInterval(precisionInterval);
              fire();
            }
          }, 1);
        }
        return;
      }

      requestAnimationFrame(executeTimer);
    };

    requestAnimationFrame(executeTimer);
  };

  // 반응형 크기 가져오기
  const sizes = getResponsiveSize();

  // 플로팅 버튼 생성 (인증 상태 표시)
  const floatingBtn = document.createElement('div');
  floatingBtn.id = '_tkFloatingBtn';
  floatingBtn.innerHTML = '🎫';
  Object.assign(floatingBtn.style, {
    position: 'fixed',
    bottom: sizes.floatingBtnBottom,
    right: sizes.floatingBtnRight,
    width: sizes.floatingBtnSize,
    height: sizes.floatingBtnSize,
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: sizes.floatingBtnSize === '50px' ? '20px' : '24px',
    cursor: 'pointer',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
    zIndex: 9998,
    transition: 'all 0.3s ease',
    userSelect: 'none'
  });

  floatingBtn.onmouseover = () => {
    floatingBtn.style.transform = 'scale(1.1)';
  };

  floatingBtn.onmouseout = () => {
    floatingBtn.style.transform = 'scale(1)';
  };

  // 메인 패널 생성
  const mainPanel = document.createElement('div');
  mainPanel.id = '_tkPanel';
  Object.assign(mainPanel.style, {
    position: 'fixed',
    bottom: sizes.panelBottom,
    right: sizes.panelRight,
    width: sizes.panelWidth + 'px',
    maxHeight: sizes.panelMaxHeight + 'px',
    background: 'white',
    borderRadius: '16px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    zIndex: 9997,
    opacity: '0',
    transform: 'translateY(20px) scale(0.95)',
    transition: 'all 0.3s ease',
    pointerEvents: 'none',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column'
  });

  // 패널 내용 구성
  const panelContent = document.createElement('div');
  Object.assign(panelContent.style, {
    padding: sizes.padding,
    paddingBottom: '28px',
    overflowY: 'auto',
    flex: '1 1 auto',
    minHeight: '0',
    boxSizing: 'border-box',
    fontSize: `calc(14px * ${sizes.fontSize})`
  });

  // 헤더 (인증 정보 및 사용자 타입 포함)
  const userTypeLabel = userType === 'premium' ? '고급형 ⭐' : '일반형';
  const userTypeBadgeStyle = userType === 'premium' 
    ? 'background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%); color: white;'
    : 'background: #9ca3af; color: white;';
  
  const header = document.createElement('div');
  header.innerHTML = `
    <h2 style="margin: 0 0 4px 0; font-size: calc(18px * ${sizes.fontSize}); font-weight: 700; color: #1f2937; text-align: center;">⚾ 티켓링크 예매 도구</h2>
    <div style="display: flex; justify-content: center; align-items: center; gap: 8px; margin-bottom: 8px;">
      <div style="font-size: calc(11px * ${sizes.fontSize}); color: #10b981;">✅ 고급형 버전</div>
      <div style="
        padding: 2px 8px;
        border-radius: 4px;
        font-size: calc(10px * ${sizes.fontSize});
        font-weight: 700;
        ${userTypeBadgeStyle}
      ">${userTypeLabel}</div>
    </div>
    <div id="_tkClock" style="font-size: calc(12px * ${sizes.fontSize}); font-weight: 600; color: #6b7280; text-align: center;">⏳ 시간 보정 중...</div>
  `;
  Object.assign(header.style, {
    marginBottom: '16px',
    paddingBottom: '16px',
    borderBottom: '2px solid #f3f4f6'
  });

  // 모드 선택 버튼 그룹 (순서: 일반/일반(모바일), 구단/구단(모바일))
  const modeButtonGroup = document.createElement('div');
  
  // 권한 안내 메시지 (일반형 사용자에게만 표시)
  const permissionNotice = userType === 'basic' 
    ? `<div style="
        background: #fef3c7;
        border: 1px solid #fbbf24;
        border-radius: 8px;
        padding: 8px;
        margin-bottom: 8px;
        font-size: calc(11px * ${sizes.fontSize});
        color: #92400e;
        text-align: center;
      ">
        ℹ️ 일반형 회원: 일반/일반(모바일) 모드만 사용 가능
      </div>`
    : '';
  
  modeButtonGroup.innerHTML = `
    ${permissionNotice}
    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 12px;">
      <button id="_tkNormalMode" style="
        padding: 8px;
        background: #3b82f6;
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: calc(12px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">일반</button>
      
      <button id="_tkMobileMode" style="
        padding: 8px;
        background: #e5e7eb;
        color: #6b7280;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: calc(12px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">일반(모바일)</button>
      
      <button id="_tkFacilityMode" style="
        padding: 8px;
        background: #e5e7eb;
        color: #6b7280;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: calc(12px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">구단</button>
      
      <button id="_tkFacilityMobileMode" style="
        padding: 8px;
        background: #e5e7eb;
        color: #6b7280;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: calc(12px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">구단(모바일)</button>
    </div>
  `;

  // 상태 표시
  const statusCard = document.createElement('div');
  Object.assign(statusCard.style, {
    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
    borderRadius: '12px',
    padding: '12px',
    marginBottom: '16px',
    color: 'white',
    fontSize: `calc(13px * ${sizes.fontSize})`,
    fontWeight: '600'
  });



const parseRedirectCookie = () => {
  const redirectData = getCookie('tk_redirect_data');
  if (!redirectData) return null;
  try {
    return JSON.parse(decodeURIComponent(redirectData));
  } catch (e) {
    return null;
  }
};

const getManualRedirectData = () => {
  const pidEl = document.getElementById('_tkManualPid');
  const sidEl = document.getElementById('_tkManualSid');
  if (!pidEl || !sidEl) return null;

  const pid = (pidEl.value || '').trim();
  const sid = (sidEl.value || '').trim();
  if (!pid || !sid) return null;
  if (!/^\d+$/.test(pid) || !/^\d+$/.test(sid)) return null;

  return {
    pid,
    sid,
    label: `수동입력 | PID ${pid} / SID ${sid}`,
    timestamp: Date.now(),
    manual: true
  };
};

const getActiveRedirectData = () => {
  return getManualRedirectData() || parseRedirectCookie();
};

const applyManualRedirect = () => {
  const pidEl = document.getElementById('_tkManualPid');
  const sidEl = document.getElementById('_tkManualSid');
  const pid = (pidEl?.value || '').trim();
  const sid = (sidEl?.value || '').trim();

  if (!/^\d+$/.test(pid)) {
    alert('Product ID를 확인하세요.');
    pidEl?.focus();
    return;
  }
  if (!/^\d+$/.test(sid)) {
    alert('Schedule ID를 확인하세요.');
    sidEl?.focus();
    return;
  }

  const data = {
    pid,
    sid,
    label: `수동입력 | PID ${pid} / SID ${sid}`,
    timestamp: Date.now(),
    manual: true
  };

  setCookie('tk_redirect_data', encodeURIComponent(JSON.stringify(data)));
  setupRedirect(pid, sid, data.label);
  updateStatus();
  updateBookingBtn();
  updateScheduleButtons();
};


const updateStatus = () => {
  const data = getActiveRedirectData();
  if (data) {
    const modeText = window.FACILITY_MOBILE_MODE ? '구단모바일' :
                     window.FACILITY_MODE ? '구단' :
                     window.MOBILE_MODE ? '모바일' : '일반';

    if (data.manual) {
      statusCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
          <div style="flex: 1;">
            <div style="font-size: calc(13px * ${sizes.fontSize}); font-weight: 700; margin-bottom: 4px;">✍️ 수동 입력</div>
            <div style="font-size: calc(11px * ${sizes.fontSize}); opacity: 0.95;">PID ${data.pid} / SID ${data.sid}</div>
            <div style="font-size: calc(10px * ${sizes.fontSize}); opacity: 0.8; margin-top: 4px;">모드: ${modeText}</div>
          </div>
          <button id="_tkClearBtn" style="
            background: rgba(255,255,255,0.3);
            border: 1px solid white;
            color: white;
            padding: 6px 10px;
            border-radius: 6px;
            cursor: pointer;
            font-size: calc(11px * ${sizes.fontSize});
            font-weight: 600;
          ">해제</button>
        </div>
      `;
      return;
    }

    const parts = String(data.label || '').split(' | ');
    const dateTime = parts[0] || '';
    const teams = parts[1] || `PID ${data.pid} / SID ${data.sid}`;

    statusCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
        <div style="flex: 1;">
          <div style="font-size: calc(13px * ${sizes.fontSize}); font-weight: 600; margin-bottom: 4px;">🎯 ${dateTime}</div>
          <div style="font-size: calc(11px * ${sizes.fontSize}); opacity: 0.9;">${teams}</div>
          <div style="font-size: calc(10px * ${sizes.fontSize}); opacity: 0.8; margin-top: 4px;">모드: ${modeText}</div>
        </div>
        <button id="_tkClearBtn" style="
          background: rgba(255,255,255,0.3);
          border: 1px solid white;
          color: white;
          padding: 6px 10px;
          border-radius: 6px;
          cursor: pointer;
          font-size: calc(11px * ${sizes.fontSize});
          font-weight: 600;
        ">해제</button>
      </div>
    `;
  } else {
    statusCard.innerHTML = '<div style="text-align: center;">💤 리다이렉트 미설정</div>';
  }
};

// 컨트롤 패널
  const inputWidth = sizes.fontSize === '0.9' ? '40px' : '45px';
  const msInputWidth = sizes.fontSize === '0.9' ? '48px' : '55px';
  
  const controlPanel = document.createElement('div');
  controlPanel.innerHTML = `
    <!-- 시간 기준 탭 -->
    <div style="margin-bottom: 12px;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
        <button id="_tkPcTimeTab" style="
          padding: 10px;
          background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: calc(13px * ${sizes.fontSize});
          font-weight: 700;
          transition: all 0.2s;
        ">🖥️ PC시간</button>
        
        <button id="_tkServerTimeTab" style="
          padding: 10px;
          background: #e5e7eb;
          color: #6b7280;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: calc(13px * ${sizes.fontSize});
          font-weight: 700;
          transition: all 0.2s;
        ">🌐 서버시간</button>
      </div>
    </div>

    <!-- 수동 Product/Schedule ID -->
    <div style="margin-bottom: 16px;">
      <label style="display: block; font-size: calc(12px * ${sizes.fontSize}); font-weight: 600; color: #6b7280; margin-bottom: 8px; text-align: center;">
        수동 Product / Schedule ID
      </label>
      <div style="display:grid; grid-template-columns: 1fr 1fr auto; gap: 8px;">
        <input type="text" id="_tkManualPid" placeholder="Product ID" style="
          width: 100%;
          padding: 8px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(13px * ${sizes.fontSize});
          text-align: center;
          box-sizing: border-box;
        ">
        <input type="text" id="_tkManualSid" placeholder="Schedule ID" style="
          width: 100%;
          padding: 8px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(13px * ${sizes.fontSize});
          text-align: center;
          box-sizing: border-box;
        ">
        <button id="_tkApplyManualBtn" style="
          padding: 8px 10px;
          background: #8b5cf6;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: calc(12px * ${sizes.fontSize});
          font-weight: 700;
          white-space: nowrap;
        ">적용</button>
      </div>
      <div style="font-size: calc(10px * ${sizes.fontSize}); color: #9ca3af; margin-top: 4px; text-align: center;">
        스케줄 버튼 대신 직접 PID/SID를 넣어도 예매/타이머 가능
      </div>
    </div>

    <!-- 시간 입력 필드 -->
    <div style="margin-bottom: 16px;">
      <label style="display: block; font-size: calc(12px * ${sizes.fontSize}); font-weight: 600; color: #6b7280; margin-bottom: 8px; text-align: center;">
        예약 시간 설정
      </label>
      <div style="display: flex; gap: 4px; align-items: center; justify-content: center;">
        <input type="number" id="_tkHour" min="0" max="23" placeholder="00" style="
          width: ${inputWidth};
          padding: 8px 4px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(14px * ${sizes.fontSize});
          text-align: center;
          font-family: monospace;
        ">
        <span style="font-weight: bold; color: #6b7280;">:</span>
        <input type="number" id="_tkMinute" min="0" max="59" placeholder="00" style="
          width: ${inputWidth};
          padding: 8px 4px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(14px * ${sizes.fontSize});
          text-align: center;
          font-family: monospace;
        ">
        <span style="font-weight: bold; color: #6b7280;">:</span>
        <input type="number" id="_tkSecond" min="0" max="59" placeholder="00" style="
          width: ${inputWidth};
          padding: 8px 4px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(14px * ${sizes.fontSize});
          text-align: center;
          font-family: monospace;
        ">
        <span style="font-weight: bold; color: #6b7280;">:</span>
        <input type="number" id="_tkMillisecond" min="0" max="999" placeholder="000" style="
          width: ${msInputWidth};
          padding: 8px 4px;
          border: 2px solid #e2e8f0;
          border-radius: 6px;
          font-size: calc(14px * ${sizes.fontSize});
          text-align: center;
          font-family: monospace;
        ">
      </div>
      <div style="font-size: calc(10px * ${sizes.fontSize}); color: #9ca3af; margin-top: 4px; text-align: center;">
        시(0-23) : 분(0-59) : 초(0-59) : 밀리초(0-999)
      </div>
    </div>
    
    <!-- 타이밍 마진 (PC시간 탭에서만 표시) -->
    <div id="_tkMarginSection" style="margin-bottom: 16px;">
      <label style="display: block; font-size: calc(12px * ${sizes.fontSize}); font-weight: 600; color: #6b7280; margin-bottom: 8px; text-align: center;">
        타이밍 마진 (ms) [-빠르게 / +느리게]
      </label>
      <input type="number" id="_tkMarginInput" value="0" style="
        width: 100%;
        padding: 8px;
        border: 2px solid #e2e8f0;
        border-radius: 6px;
        font-size: calc(14px * ${sizes.fontSize});
        text-align: center;
      ">
      <div style="font-size: calc(10px * ${sizes.fontSize}); color: #9ca3af; margin-top: 4px; text-align: center;">
        -400: 0.4초 빠르게 | 0: 정시 | +400: 0.4초 느리게
      </div>
    </div>
    
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
      <button id="_tkTimerBtn" style="
        padding: 12px;
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        color: white;
        border: none;
        border-radius: 10px;
        cursor: pointer;
        font-size: calc(14px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">예약</button>
      
      <button id="_tkBookingBtn" style="
        padding: 12px;
        background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
        color: white;
        border: none;
        border-radius: 10px;
        cursor: pointer;
        font-size: calc(14px * ${sizes.fontSize});
        font-weight: 600;
        transition: all 0.2s;
      ">예매하기</button>
    </div>
    
    <button id="_tkRefreshBtn" style="
      width: 100%;
      padding: 10px;
      background: #f3f4f6;
      color: #4b5563;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      cursor: pointer;
      font-size: calc(13px * ${sizes.fontSize});
      font-weight: 600;
      transition: all 0.2s;
      margin-bottom: 16px;
    ">🔄 경기 정보 새로고침</button>
    <button id="_tkSaveLogBtn" style="
      width: 100%;
      padding: 10px;
      background: #f3f4f6;
      color: #4b5563;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      cursor: pointer;
      font-size: calc(13px * ${sizes.fontSize});
      font-weight: 600;
      transition: all 0.2s;
      margin-bottom: 16px;
    ">💾 로그 저장</button>
  `;

  // 스케줄 컨테이너
  const scheduleContainer = document.createElement('div');
  scheduleContainer.id = '_tkSchedules';
  Object.assign(scheduleContainer.style, {
    maxHeight: '400px',
    overflowY: 'auto',
    borderTop: '2px solid #f3f4f6',
    paddingTop: '16px'
  });

  // 조립
  panelContent.appendChild(header);
  panelContent.appendChild(modeButtonGroup);
  panelContent.appendChild(statusCard);
  panelContent.appendChild(controlPanel);
  panelContent.appendChild(scheduleContainer);
  mainPanel.appendChild(panelContent);

  document.body.appendChild(floatingBtn);
  document.body.appendChild(mainPanel);

  // 패널 토글 함수
  const togglePanel = () => {
    isPanelOpen = !isPanelOpen;
    if (isPanelOpen) {
      mainPanel.style.opacity = '1';
      mainPanel.style.transform = 'translateY(0) scale(1)';
      mainPanel.style.pointerEvents = 'auto';
      floatingBtn.style.transform = 'rotate(180deg)';
    } else {
      mainPanel.style.opacity = '0';
      mainPanel.style.transform = 'translateY(20px) scale(0.95)';
      mainPanel.style.pointerEvents = 'none';
      floatingBtn.style.transform = 'rotate(0)';
    }
  };

  floatingBtn.onclick = togglePanel;

  // 모드 버튼 업데이트 함수
  const updateModeButtons = () => {
    const normalBtn = document.getElementById('_tkNormalMode');
    const facilityBtn = document.getElementById('_tkFacilityMode');
    const mobileBtn = document.getElementById('_tkMobileMode');
    const facilityMobileBtn = document.getElementById('_tkFacilityMobileMode');
    
    // 구단 사이트 감지 (facility 또는 facility-m 도메인)
    const isFacilitySite = /facility(-m)?\.ticketlink\.co\.kr/.test(window.location.hostname);
    
    // 모든 버튼 초기화
    [normalBtn, facilityBtn, mobileBtn, facilityMobileBtn].forEach(btn => {
      btn.style.background = '#e5e7eb';
      btn.style.color = '#6b7280';
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
    });
    
    // 🔒 권한 체크: basic 사용자는 구단/구단모바일 버튼 비활성화
    if (!hasPremiumAccess()) {
      facilityBtn.disabled = true;
      facilityBtn.style.opacity = '0.4';
      facilityBtn.style.cursor = 'not-allowed';
      facilityBtn.title = '고급형 회원 전용 기능입니다';
      
      facilityMobileBtn.disabled = true;
      facilityMobileBtn.style.opacity = '0.4';
      facilityMobileBtn.style.cursor = 'not-allowed';
      facilityMobileBtn.title = '고급형 회원 전용 기능입니다';
      
      // basic 사용자가 구단 모드를 선택했다면 일반 모드로 변경
      if (window.FACILITY_MODE || window.FACILITY_MOBILE_MODE) {
        console.log('[TK Tool] 권한 없음 - 일반 모드로 전환');
        window.NORMAL_MODE = true;
        window.FACILITY_MODE = false;
        window.MOBILE_MODE = false;
        window.FACILITY_MOBILE_MODE = false;
      }
    }
    
    // 구단 사이트인 경우 일반/모바일 버튼 비활성화
    if (isFacilitySite) {
      normalBtn.disabled = true;
      normalBtn.style.opacity = '0.4';
      normalBtn.style.cursor = 'not-allowed';
      normalBtn.title = '구단 사이트에서는 사용할 수 없습니다';
      
      mobileBtn.disabled = true;
      mobileBtn.style.opacity = '0.4';
      mobileBtn.style.cursor = 'not-allowed';
      mobileBtn.title = '구단 사이트에서는 사용할 수 없습니다';
      
      // 구단 사이트에서 일반/모바일 모드가 선택되어 있으면 구단 모드로 변경
      if (window.NORMAL_MODE || window.MOBILE_MODE) {
        // premium 사용자인 경우에만 구단 모드로 전환
        if (hasPremiumAccess()) {
          window.NORMAL_MODE = false;
          window.MOBILE_MODE = false;
          window.FACILITY_MODE = true;
          window.FACILITY_MOBILE_MODE = false;
        } else {
          // basic 사용자는 구단 사이트에서 사용 불가
          console.log('[TK Tool] 권한 없음 - 구단 사이트 접근 불가');
          alert('⚠️ 구단 사이트 기능은 고급형 회원 전용입니다.\n일반 사이트를 이용해주세요.');
        }
      }
    }
    
    // 활성 모드 강조
    if (window.FACILITY_MOBILE_MODE) {
      facilityMobileBtn.style.background = '#8b5cf6';
      facilityMobileBtn.style.color = 'white';
    } else if (window.FACILITY_MODE) {
      facilityBtn.style.background = '#059669';
      facilityBtn.style.color = 'white';
    } else if (window.MOBILE_MODE) {
      mobileBtn.style.background = '#17a2b8';
      mobileBtn.style.color = 'white';
    } else {
      normalBtn.style.background = '#3b82f6';
      normalBtn.style.color = 'white';
    }
    
    // 상태 업데이트
    updateStatus();
    
    // 저장된 리다이렉트가 있으면 재적용
    const savedRedirect = getCookie('tk_redirect_data');
    if (savedRedirect) {
      try {
        const data = JSON.parse(decodeURIComponent(savedRedirect));
        setupRedirect(data.pid, data.sid, data.label);
      } catch (e) {}
    }
  };

  // 모드 버튼 이벤트
  document.getElementById('_tkNormalMode').onclick = () => {
    window.NORMAL_MODE = true;
    window.FACILITY_MODE = false;
    window.MOBILE_MODE = false;
    window.FACILITY_MOBILE_MODE = false;
    updateModeButtons();
  };

  document.getElementById('_tkFacilityMode').onclick = () => {
    // 권한 체크
    if (!hasPremiumAccess()) {
      alert('⚠️ 구단 모드는 고급형 회원 전용 기능입니다.\n\n일반형 회원은 "일반" 또는 "일반(모바일)" 모드만 사용 가능합니다.');
      return;
    }
    
    window.NORMAL_MODE = false;
    window.FACILITY_MODE = true;
    window.MOBILE_MODE = false;
    window.FACILITY_MOBILE_MODE = false;
    updateModeButtons();
  };

  document.getElementById('_tkMobileMode').onclick = () => {
    window.NORMAL_MODE = false;
    window.FACILITY_MODE = false;
    window.MOBILE_MODE = true;
    window.FACILITY_MOBILE_MODE = false;
    updateModeButtons();
  };

  document.getElementById('_tkFacilityMobileMode').onclick = () => {
    // 권한 체크
    if (!hasPremiumAccess()) {
      alert('⚠️ 구단(모바일) 모드는 고급형 회원 전용 기능입니다.\n\n일반형 회원은 "일반" 또는 "일반(모바일)" 모드만 사용 가능합니다.');
      return;
    }
    
    window.NORMAL_MODE = false;
    window.FACILITY_MODE = false;
    window.MOBILE_MODE = false;
    window.FACILITY_MOBILE_MODE = true;
    updateModeButtons();
  };

  // 이벤트 리스너들
  panelContent.addEventListener('click', (e) => {
    if (e.target.id === '_tkClearBtn') {
      clearRedirect();
      updateStatus();
      updateBookingBtn();
      updateScheduleButtons();
    }
  });

  document.getElementById('_tkApplyManualBtn').onclick = applyManualRedirect;
  ['_tkManualPid', '_tkManualSid'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('input', () => {
      updateStatus();
      updateBookingBtn();
      updateScheduleButtons();
    });
  });

  // 타이머 버튼
  document.getElementById('_tkTimerBtn').onclick = startTimer;

  // 시간 기준 탭 전환
  let useServerTime = false; // 기본은 PC시간
  
  const pcTimeTab = document.getElementById('_tkPcTimeTab');
  const serverTimeTab = document.getElementById('_tkServerTimeTab');
  const marginSection = document.getElementById('_tkMarginSection');
  
  pcTimeTab.onclick = () => {
    useServerTime = false;
    
    // 탭 스타일 변경
    pcTimeTab.style.background = 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)';
    pcTimeTab.style.color = 'white';
    serverTimeTab.style.background = '#e5e7eb';
    serverTimeTab.style.color = '#6b7280';
    
    // 마진 섹션 표시
    marginSection.style.display = 'block';
  };
  
  serverTimeTab.onclick = () => {
    useServerTime = true;
    
    // 탭 스타일 변경
    serverTimeTab.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
    serverTimeTab.style.color = 'white';
    pcTimeTab.style.background = '#e5e7eb';
    pcTimeTab.style.color = '#6b7280';
    
    // 마진 섹션 숨김
    marginSection.style.display = 'none';
  };

  // 예매 버튼

const updateBookingBtn = () => {
  const btn = document.getElementById('_tkBookingBtn');
  const timerBtn = document.getElementById('_tkTimerBtn');
  const data = getActiveRedirectData();

  if (data) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.onclick = () => {
      window.open(getRedirectUrl(data.pid, data.sid), '_blank');
    };

    timerBtn.disabled = false;
    timerBtn.style.opacity = '1';
    timerBtn.style.cursor = 'pointer';
  } else {
    btn.disabled = true;
    btn.style.opacity = '0.5';
    btn.style.cursor = 'not-allowed';

    timerBtn.disabled = true;
    timerBtn.style.opacity = '0.5';
    timerBtn.style.cursor = 'not-allowed';
  }
};

// 새로고침 버튼
  document.getElementById('_tkSaveLogBtn').onclick = () => {
    if (!window._tkLogs || window._tkLogs.length === 0) {
      alert('저장할 로그가 없습니다.');
      return;
    }
    const text = window._tkLogs.join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const pad = (n, l = 2) => String(n).padStart(l, '0');
    a.download = `tktool_${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.txt`;
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  document.getElementById('_tkRefreshBtn').onclick = async () => {
    const btn = document.getElementById('_tkRefreshBtn');
    btn.disabled = true;
    btn.textContent = '⏳ 로딩 중...';
    
    try {
      const container = document.getElementById('_tkSchedules');
      container.innerHTML = '';
      await loadTicketlinkSchedules();
      btn.textContent = '🔄 경기 정보 새로고침';
    } catch (error) {
      btn.textContent = '⌛ 새로고침 실패';
      setTimeout(() => {
        btn.textContent = '🔄 경기 정보 새로고침';
      }, 2000);
    } finally {
      btn.disabled = false;
    }
  };

  // 스케줄 버튼 업데이트
  const updateScheduleButtons = () => {
    const data = getActiveRedirectData();
    let activeKey = '';
    if (data) {
      activeKey = data.pid + '_' + data.sid;
    }

    document.querySelectorAll('._tkScheduleBtn').forEach(btn => {
      const isActive = btn.dataset.redirect === activeKey;
      if (isActive) {
        btn.style.background = '#10b981';
        btn.style.color = 'white';
        btn.style.fontWeight = '700';
        btn.style.border = '2px solid #059669';
      } else {
        btn.style.background = '#f9fafb';
        btn.style.color = '#4b5563';
        btn.style.fontWeight = '500';
        btn.style.border = '1px solid #e5e7eb';
      }
    });
  };

  // 서버 시간 동기화
  let serverTime, performanceStart;
  let ticketlinkServerTimeOffset = 0; // 티켓링크 서버시간과 PC시간 차이

  function startClock(clockElement, syncedTime, perfStart) {
    serverTime = syncedTime;
    performanceStart = perfStart;

    function updateClock() {
      // PC 시간 (기존 방식)
      const pcNow = new Date(syncedTime + (performance.now() - perfStart));
      const pcHours = String(pcNow.getHours()).padStart(2, '0');
      const pcMinutes = String(pcNow.getMinutes()).padStart(2, '0');
      const pcSeconds = String(pcNow.getSeconds()).padStart(2, '0');
      const pcMilliseconds = String(pcNow.getMilliseconds()).padStart(3, '0');
      
      // 티켓링크 서버시간 (오프셋 적용)
      const serverNow = new Date(Date.now() + ticketlinkServerTimeOffset);
      const serverHours = String(serverNow.getHours()).padStart(2, '0');
      const serverMinutes = String(serverNow.getMinutes()).padStart(2, '0');
      const serverSeconds = String(serverNow.getSeconds()).padStart(2, '0');
      const serverMilliseconds = String(serverNow.getMilliseconds()).padStart(3, '0');
      
      clockElement.innerHTML = `
        <div style="font-size: 13px; line-height: 1.5;">
          <div style="margin-bottom: 2px;">
            <span style="color: #6b7280; font-weight: 600;">PC시간:</span> 
            <span style="font-weight: 700; color: #3b82f6;">${pcHours}:${pcMinutes}:${pcSeconds}:${pcMilliseconds}</span>
          </div>
          <div>
            <span style="color: #6b7280; font-weight: 600;">서버시간:</span> 
            <span style="font-weight: 700; color: #10b981;">${serverHours}:${serverMinutes}:${serverSeconds}:${serverMilliseconds}</span>
          </div>
        </div>
      `;
    }

    // requestAnimationFrame 기반 시계 (더 정확하고 부드러움)
    function rafLoop() {
      if (!window._serverClockRunning) return;
      updateClock();
      requestAnimationFrame(rafLoop);
    }
    window._serverClockRunning = true;
    rafLoop();
  }

  // 티켓링크 서버시간 API
  async function getTicketlinkServerTime() {
    try {
      const response = await fetch('https://mapi.ticketlink.co.kr/mapi/date/now');
      const json = await response.json();
      
      if (json.success && json.data) {
        // json.data는 밀리초 단위 Unix Timestamp
        return json.data;
      }
      throw new Error('서버시간 API 응답 실패');
    } catch (error) {
      console.error('[TK Tool] 티켓링크 서버시간 가져오기 실패:', error);
      return null;
    }
  }

  // 서버 시간 가져오기 (기존 방식 - fallback용)
  async function getServerTime(url) {
    let samples = [];
    let lastSeconds = null;
    let avgLatency = 0;
    let completed = false;
    let serverTimeMs = 0;
    let localTimeMs = 0;

    for (let i = 0; i < 80 && !completed; i++) {
      const startTime = performance.now();
      const response = await fetch(url, {
        method: 'HEAD',
        mode: 'cors'
      });
      const endTime = performance.now();
      const dateHeader = response.headers.get('Date');

      if (dateHeader) {
        const serverDate = new Date(dateHeader);
        const currentSeconds = serverDate.getSeconds();

        samples.push(endTime - startTime);

        if (lastSeconds !== null && currentSeconds !== lastSeconds) {
          avgLatency = samples.reduce((sum, val) => sum + val, 0) / samples.length;
          serverTimeMs = serverDate.getTime() - Math.round(avgLatency);
          localTimeMs = endTime;
          completed = true;
        }

        lastSeconds = currentSeconds;
      }

      await new Promise(resolve => setTimeout(resolve, 40));
    }

    if (!completed) {
      throw new Error('서버시간 실패');
    }

    return [serverTimeMs, localTimeMs];
  }

  // 티켓링크 스케줄 로드
  const loadTicketlinkSchedules = async () => {
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    
    // URL 패턴에 따라 다른 API 호출
    const pathMatch = location.pathname.match(/\/sports\/(\d+)\/(\d+)/);
    const scheduleMatch = location.pathname.match(/\/reserve\/product\/(\d+)\/schedule\/sports/);
    
    if (scheduleMatch) {
      // 구단 스케줄 페이지 - 농구/배구 API 사용
      await loadClubTeamSchedules(scheduleMatch[1]);
    } else if (pathMatch) {
      // 기존 스포츠 페이지
      await loadDefaultSchedules(pathMatch);
    }
  };

  // 기존 스포츠 페이지 스케줄 로드 (기존 로직)
  const loadDefaultSchedules = async (pathMatch) => {
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const [, categoryId, teamId] = pathMatch;
    const today = new Date();
    const startDate = today.toISOString().slice(0, 10).replace(/-/g, '');
    const endDate = new Date(today.setMonth(today.getMonth() + 3)).toISOString().slice(0, 10).replace(/-/g, '');
    
    const apiUrl = `https://mapi.ticketlink.co.kr/mapi/sports/schedules?categoryId=${categoryId}&teamId=${teamId}&startDate=${startDate}&endDate=${endDate}`;
    const response = await fetch(apiUrl);

    if (response.ok) {
      const { data: { schedules } } = await response.json();
      const container = document.getElementById('_tkSchedules');
      const sizes = getResponsiveSize();
      
      if (schedules && schedules.length > 0) {
        const homeGames = schedules.filter(s => s.homeTeam?.teamId == teamId);
        
        homeGames.forEach(schedule => {
          renderScheduleButton(container, schedule, schedule.homeTeam?.teamId, dayNames, sizes);
        });
      }
    }
  };

  // 구단 페이지 스케줄 로드 - clubTeamGame API 직접 호출
  const loadClubTeamSchedules = async (productId) => {
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const container = document.getElementById('_tkSchedules');
    const sizes = getResponsiveSize();

    try {
      // 방법1: clubTeamGame API 직접 호출
      const params = new URLSearchParams(window.location.search);
      const partnerId = params.get('partnerId') || '';

      // URL에서 partnerId 추출 (페이지 스크립트에서)
      let partnerIdFromPage = '';
      document.querySelectorAll('script:not([src])').forEach(s => {
        const m = s.textContent.match(/partnerId['":\s]+([A-Za-z0-9+/=]+)/);
        if (m) partnerIdFromPage = m[1];
      });

      const apiUrl = `/sports/api/clubTeamGame?productId=${productId}&channelId=10&qualificationCode=01&partnerId=${encodeURIComponent(partnerIdFromPage)}&teamId=`;
      const response = await fetch(apiUrl);

      if (response.ok) {
        const data = await response.json();
        if (data && data.data && data.data.length > 0) {
          data.data.forEach(item => {
            const onDate = item.onDate ? new Date(item.onDate) : null;
            const schedule = {
              productId: item.productId,
              scheduleId: item.scheduleId,
              scheduleDate: item.onDate || 0,
              homeTeam: { teamName: item.homeTeamName || '홈팀', teamId: item.homeTeamId },
              awayTeam: { teamName: item.awayTeamName || '어웨이팀', teamId: item.awayTeamId },
              reserveStateCode: item.reserveStateCode,
              reserveStateLabel: item.reserveStateLabel
            };
            renderScheduleButton(container, schedule, item.homeTeamId, dayNames, sizes);
          });
          return;
        }
      }

      // 방법2: 캐시된 데이터 사용
      if (window._tkClubTeamGameCache) {
        window._tkClubTeamGameCache.forEach(item => {
          const schedule = {
            productId: item.productId,
            scheduleId: item.scheduleId,
            scheduleDate: item.onDate || 0,
            homeTeam: { teamName: item.homeTeamName || '홈팀', teamId: item.homeTeamId },
            awayTeam: { teamName: item.awayTeamName || '어웨이팀', teamId: item.awayTeamId },
            reserveStateCode: item.reserveStateCode,
            reserveStateLabel: item.reserveStateLabel
          };
          renderScheduleButton(container, schedule, item.homeTeamId, dayNames, sizes);
        });
        return;
      }

      container.innerHTML = `<div style="text-align:center; color:#ef4444; font-size:12px; padding:16px;">
        ⚠️ 페이지에서 경기 목록을 찾지 못했습니다.<br>
        <span style="color:#6b7280; font-size:11px;">수동으로 PID/SID를 입력해 주세요.</span>
      </div>`;

    } catch (error) {
      container.innerHTML = `<div style="text-align:center; color:#ef4444; font-size:12px; padding:16px;">
        ⚠️ 오류: ${error.message}<br>
        <span style="color:#6b7280; font-size:11px;">수동으로 PID/SID를 입력해 주세요.</span>
      </div>`;
    }
  };

  // 스케줄 버튼 렌더링 함수 (공통)
  const renderScheduleButton = (container, schedule, teamId, dayNames, sizes) => {
          const gameDate = new Date(schedule.scheduleDate);
          const month = ('0' + (gameDate.getMonth() + 1)).slice(-2);
          const day = ('0' + gameDate.getDate()).slice(-2);
          const dayName = dayNames[gameDate.getDay()];
          const hours = ('0' + gameDate.getHours()).slice(-2);
          const minutes = ('0' + gameDate.getMinutes()).slice(-2);
          const homeTeam = schedule.homeTeam?.teamName || '홈팀';
          const awayTeam = schedule.awayTeam?.teamName || '어웨이팀';
          
          const label = `${month}.${day}(${dayName}) ${hours}:${minutes} | ${homeTeam} vs ${awayTeam}`;
          
          const btn = document.createElement('button');
          btn.className = '_tkScheduleBtn';
          btn.dataset.redirect = `${schedule.productId}_${schedule.scheduleId}`;
          
          // 첫 번째 줄 - 날짜와 시간
          const line1 = document.createElement('div');
          line1.textContent = `${month}.${day}(${dayName}) ${hours}:${minutes}`;
          line1.style.cssText = `font-size: calc(13px * ${sizes.fontSize}); font-weight: 600; margin-bottom: 4px; pointer-events: none; text-align: center;`;
          
          // 두 번째 줄 - 팀 정보
          const line2 = document.createElement('div');
          line2.textContent = `${homeTeam} vs ${awayTeam}`;
          line2.style.cssText = `font-size: calc(11px * ${sizes.fontSize}); opacity: 0.9; pointer-events: none; text-align: center;`;
          
          btn.appendChild(line1);
          btn.appendChild(line2);
          
          // 현재 선택된 경기인지 확인
          const redirectData = getCookie('tk_redirect_data');
          let isActive = false;
          if (redirectData) {
            try {
              const data = JSON.parse(decodeURIComponent(redirectData));
              isActive = data.pid === schedule.productId && data.sid === schedule.scheduleId;
            } catch (e) {}
          }
          
          Object.assign(btn.style, {
            width: '100%',
            padding: '12px',
            marginBottom: '8px',
            border: isActive ? '2px solid #059669' : '1px solid #e5e7eb',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: `calc(12px * ${sizes.fontSize})`,
            background: isActive ? '#10b981' : '#f9fafb',
            color: isActive ? 'white' : '#4b5563',
            textAlign: 'center',
            fontWeight: isActive ? '700' : '500',
            transition: 'all 0.2s',
            display: 'block',
            lineHeight: '1.2'
          });
          
          btn.onmouseover = () => {
            if (!isActive) {
              btn.style.background = '#f3f4f6';
              btn.style.transform = 'translateX(4px)';
            }
          };
          
          btn.onmouseout = () => {
            const redirectData = getCookie('tk_redirect_data');
            let stillActive = false;
            if (redirectData) {
              try {
                const data = JSON.parse(decodeURIComponent(redirectData));
                stillActive = data.pid === schedule.productId && data.sid === schedule.scheduleId;
              } catch (e) {}
            }
            
            if (!stillActive) {
              btn.style.background = '#f9fafb';
              btn.style.transform = 'translateX(0)';
            } else {
              btn.style.background = '#10b981';
            }
          };
          
          btn.onclick = () => {
            const data = {
              pid: schedule.productId,
              sid: schedule.scheduleId,
              label: label,
              timestamp: Date.now()
            };
            setCookie('tk_redirect_data', encodeURIComponent(JSON.stringify(data)));
            const manualPid = document.getElementById('_tkManualPid');
            const manualSid = document.getElementById('_tkManualSid');
            if (manualPid) manualPid.value = schedule.productId;
            if (manualSid) manualSid.value = schedule.scheduleId;
            setupRedirect(schedule.productId, schedule.scheduleId, label);
            updateStatus();
            updateBookingBtn();
            updateScheduleButtons();
          };
          
          container.appendChild(btn);
  };

  // 윈도우 리사이즈 이벤트 처리
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const sizes = getResponsiveSize();
      
      // 패널 크기 업데이트
      mainPanel.style.width = sizes.panelWidth + 'px';
      mainPanel.style.maxHeight = sizes.panelMaxHeight + 'px';
      mainPanel.style.bottom = sizes.panelBottom;
      mainPanel.style.right = sizes.panelRight;
      
      // 플로팅 버튼 크기 업데이트
      floatingBtn.style.width = sizes.floatingBtnSize;
      floatingBtn.style.height = sizes.floatingBtnSize;
      floatingBtn.style.bottom = sizes.floatingBtnBottom;
      floatingBtn.style.right = sizes.floatingBtnRight;
      floatingBtn.style.fontSize = sizes.floatingBtnSize === '50px' ? '20px' : '24px';
      
      // 패널 내용 패딩 업데이트
      panelContent.style.padding = sizes.padding;
      panelContent.style.maxHeight = sizes.panelMaxHeight + 'px';
    }, 250);
  });

  // 초기 상태 업데이트
  updateStatus();
  updateBookingBtn();
  updateModeButtons();

  // 저장된 리다이렉트 데이터 적용
  const savedRedirect = getCookie('tk_redirect_data');
  if (savedRedirect) {
    try {
      const data = JSON.parse(decodeURIComponent(savedRedirect));
      setupRedirect(data.pid, data.sid, data.label);
    } catch (e) {}
  }

  // 초기 실행
  const hostname = location.hostname;
  
  if (!hostname.includes('ticketlink.co.kr')) {
    return;
  }

  // 서버 시간 동기화
  const clockDiv = document.getElementById('_tkClock');
  
  try {
    // 1. 티켓링크 서버시간 API로 오프셋 계산
    clockDiv.innerHTML = '<div style="text-align: center; color: #6b7280;">⏳ 시간 동기화 중...</div>';
    
    const ticketlinkServerTime = await getTicketlinkServerTime();
    if (ticketlinkServerTime) {
      ticketlinkServerTimeOffset = ticketlinkServerTime - Date.now();
      console.log('[TK Tool] 티켓링크 서버시간 동기화 완료, 오프셋:', ticketlinkServerTimeOffset, 'ms');
    } else {
      console.warn('[TK Tool] 티켓링크 서버시간 API 실패, PC 시간 사용');
    }
    
    // 2. 기존 방식으로 PC 시간 동기화
    [serverTime, performanceStart] = await getServerTime(location.href);
    startClock(clockDiv, serverTime, performanceStart);
  } catch (e) {
    console.error('[TK Tool] 시간 동기화 실패:', e);
    clockDiv.innerHTML = '<div style="text-align: center; color: #ef4444;">⌛ 시간 동기화 실패</div>';
  }

  // 스케줄 로드
  await loadTicketlinkSchedules();
  
  // 시간 입력 필드 기본값 설정
  setTimeout(() => {
    const currentTime = new Date(serverTime + (performance.now() - performanceStart));
    const defaultTime = new Date(currentTime);
    defaultTime.setMinutes(defaultTime.getMinutes() + 1);
    defaultTime.setSeconds(0);
    defaultTime.setMilliseconds(0);
    
    const hourInput = document.getElementById('_tkHour');
    const minuteInput = document.getElementById('_tkMinute');
    const secondInput = document.getElementById('_tkSecond');
    const millisecondInput = document.getElementById('_tkMillisecond');
    
    if (hourInput && minuteInput && secondInput && millisecondInput) {
      hourInput.value = String(defaultTime.getHours()).padStart(2, '0');
      minuteInput.value = String(defaultTime.getMinutes()).padStart(2, '0');
      secondInput.value = '00';
      millisecondInput.value = '000';
      
      // Enter 키로 다음 필드로 이동
      hourInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          minuteInput.focus();
        }
      });
      
      minuteInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          secondInput.focus();
        }
      });
      
      secondInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          millisecondInput.focus();
        }
      });
      
      millisecondInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          document.getElementById('_tkTimerBtn').click();
        }
      });
    }
  }, 100);
  
  console.log('[TK Tool] 티켓링크 예매 도구 초기화 완료 (고급형 모드)');
})();