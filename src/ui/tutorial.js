// Interactive Step-by-Step Age of History II Tutorial Guide (Turkish)
// Highlights real HUD controls and automatically detects player actions!

export const TUTORIAL_STEPS = [
  {
    id: 'welcome',
    title: '1. Harita ve Eyalet Seçimi',
    body: 'Hoş geldiniz! Fare tekerleği ile haritayı yakınlaştırın, sol tıkla sürükleyin ve haritada kendi şehirlerinizden birine tıklayın.',
    tip: 'İpucu: Üst bardaki 🔍 Şehirler butonuyla 2.577 şehirden herhangi birine anında uçabilirsiniz.',
    highlightSelector: '.province-bar',
    triggerAction: 'select_province',
  },
  {
    id: 'budget',
    title: '2. Bütçe, Vergiler ve Yatırım',
    body: 'Sol üstteki BÜTÇE & VERGİLER panelinden Vergiler, Mallar, Yatırımlar veya Araştırma kaydırıcılarından birini oynatın.',
    tip: 'Yüksek vergi hazineyi hızla doldurur ama mutluluğu düşürür; Mallar mutluluğu ve nüfusu artırır.',
    highlightSelector: '.budget-panel',
    triggerAction: 'budget_change',
  },
  {
    id: 'recruit',
    title: '3. Ordu Toplama (Asker Bas)',
    body: 'Alt eyalet panelindeki altın renkli "⚔️ Asker Bas" butonuna tıklayın ve eyaletinizde yeni askerler basın.',
    tip: 'Asker basmak hazine, hareket puanı (MP) ve eyalet nüfusundan kullanır.',
    highlightSelector: '#btn-open-recruit',
    triggerAction: 'recruit',
  },
  {
    id: 'build',
    title: '4. Bina İnşa Etme',
    body: '"🏗️ Bina İnşa Et" butonuna tıklayarak seçili şehrinize bir Çiftlik (nüfus), Atölye (ekonomi) veya Kale (+%20 savunma) kurun.',
    tip: 'Dağlık sınırlara Kale inşa etmek düşman saldırılarını durdurmanın en etkili yoludur.',
    highlightSelector: '#btn-open-build',
    triggerAction: 'build',
  },
  {
    id: 'move',
    title: '5. İki Aşamalı Hareket & Saldırı Planlama',
    body: 'Askere sahip bir eyaletinizde "🚩 Hareket Et" butonuna basın, ardından haritada parlayan komşu eyaletlerden birine tıklayıp orduyu planlayın.',
    tip: 'Yeşil = dost eyalet, Kırmızı = düşman, Sarı = tıklarsanız otomatik Savaş İlan Edip saldırırsınız!',
    highlightSelector: '#btn-start-move',
    triggerAction: 'plan_move',
  },
  {
    id: 'next_turn',
    title: '6. Eşzamanlı Turu Çalıştır (Turu Geç)',
    body: 'Sağ üstteki "▶ TURU GEÇ" butonuna (veya Boşluk tuşuna) basın! Sizin ve yapay zeka devletlerin tüm orduları aynı anda hareket edip arazi bonuslarıyla savaşacak.',
    tip: 'Çok oyunculu odalarda bunun yerine "✓ HAZIRIM" butonuna basarsınız; herkes hazır olunca veya sayaç bitince tur çözülür.',
    highlightSelector: '#btn-next-turn',
    triggerAction: 'turn_resolved',
  },
  {
    id: 'diplomacy',
    title: '7. Diplomasi & Barış Antlaşması ile Toprak Alma',
    body: 'Üst bardan "🤝 Diplomasi" panelini açın. Savaş açtığınız devletin eyaletlerini işgal edince "🕊️ Barış Antlaşması" ekranından yıldızlarınızla (★) toprakları kalıcı olarak sınırlarınıza katabilirsiniz!',
    tip: 'Tebrikler! Artık tüm temel mekanikleri biliyorsunuz. "Bitir" deyip fethe başlayabilirsiniz.',
    highlightSelector: '[data-open-drawer="diplomacy"]',
    triggerAction: 'open_diplomacy',
  },
];

const STORAGE_KEY = 'aoh2_tutorial_done_v1';

export class TutorialManager {
  constructor(onChange) {
    this.onChange = onChange;
    this.active = false;
    this.stepIndex = 0;
    this.completedSteps = new Set();
  }

  hasCompletedBefore() {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  start() {
    this.active = true;
    this.stepIndex = 0;
    this.completedSteps.clear();
    this.onChange?.();
  }

  stop(markDone = false) {
    this.active = false;
    if (markDone) {
      try {
        localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    }
    this.clearHighlights();
    this.onChange?.();
  }

  next() {
    if (this.stepIndex < TUTORIAL_STEPS.length - 1) {
      this.stepIndex++;
      this.onChange?.();
    } else {
      this.stop(true);
    }
  }

  prev() {
    if (this.stepIndex > 0) {
      this.stepIndex--;
      this.onChange?.();
    }
  }

  notifyAction(actionName) {
    if (!this.active) return;
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (!step) return;
    if (step.triggerAction === actionName) {
      this.completedSteps.add(step.id);
      if (this.stepIndex < TUTORIAL_STEPS.length - 1) {
        this.stepIndex++;
      }
      this.onChange?.();
    }
  }

  getCurrentStep() {
    return this.active ? TUTORIAL_STEPS[this.stepIndex] : null;
  }

  clearHighlights() {
    document.querySelectorAll('.tutorial-highlight').forEach((el) => el.classList.remove('tutorial-highlight'));
  }

  applyHighlight(rootEl) {
    this.clearHighlights();
    if (!this.active || !rootEl) return;
    const step = this.getCurrentStep();
    if (!step?.highlightSelector) return;
    const target = rootEl.querySelector(step.highlightSelector);
    if (target) target.classList.add('tutorial-highlight');
  }

  renderHtml() {
    if (!this.active) return '';
    const step = this.getCurrentStep();
    if (!step) return '';
    const isLast = this.stepIndex === TUTORIAL_STEPS.length - 1;
    const isStepDone = this.completedSteps.has(step.id);

    return `
      <div class="tutorial-card">
        <div class="tutorial-head">
          <span class="tutorial-badge">📖 ÖĞRETİCİ • ADIM ${this.stepIndex + 1} / ${TUTORIAL_STEPS.length}</span>
          <button class="btn btn-sm" id="btn-tut-close" title="Öğreticiyi kapat">✕</button>
        </div>
        <div class="tutorial-title">${step.title}</div>
        <div class="tutorial-body">${step.body}</div>
        <div class="tutorial-tip">💡 ${step.tip}</div>
        <div class="tutorial-foot">
          <button class="btn btn-sm" id="btn-tut-prev" ${this.stepIndex === 0 ? 'disabled' : ''}>← Geri</button>
          <span style="font-size:10.5px;color:${isStepDone ? 'var(--green)' : 'var(--text-muted)'}">
            ${isStepDone ? '✓ Görev tamamlandı!' : 'Dene veya İleri tıkla'}
          </span>
          <button class="btn btn-sm btn-gold" id="btn-tut-next">${isLast ? '✓ Bitir' : 'İleri →'}</button>
        </div>
      </div>
    `;
  }
}
