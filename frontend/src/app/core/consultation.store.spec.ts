import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { ConsultationApi } from './consultation.api';
import { ConsultationStore } from './consultation.store';
import { StreamEvent } from './models';

describe('ConsultationStore', () => {
  let api: jasmine.SpyObj<ConsultationApi>;

  const replyWith = (...events: StreamEvent[]) =>
    api.streamReply.and.callFake(async function* () {
      yield* events;
    });
  const createStore = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: ConsultationApi, useValue: api }] });
    return TestBed.inject(ConsultationStore);
  };

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj('ConsultationApi', [
      'streamReply', 'getHealthScore', 'getPatientRecord', 'getPortrait', 'reset',
    ]);
    api.getHealthScore.and.returnValue(of(64));
    api.getPatientRecord.and.returnValue(of({ Età: '29 anni' }));
    api.getPortrait.and.returnValue(of({ image_url: 'x.svg', title: 'Titolo', description: 'Testo' }));
    api.reset.and.returnValue(of({}));
    replyWith({ delta: '<p>Ahi' }, { delta: 'mè.</p>' });
  });
  afterEach(() => localStorage.clear());

  it('assembles the streamed reply and measures the patient', async () => {
    const store = createStore();
    expect(await store.send(' gomito ')).toBeTrue();
    expect(store.messages().slice(1)).toEqual([
      { role: 'patient', text: 'gomito' },
      { role: 'doctor', text: '<p>Ahimè.</p>' },
    ]);
    expect(store.score()).toBe(64);
    expect(store.record()).toEqual({ Età: '29 anni' });
    expect(store.verdictReady()).toBeTrue();
  });

  it('does not measure when the doctor steps out of character', async () => {
    replyWith({ serious: true }, { delta: '<p>Chiami il 112.</p>' });
    const store = createStore();
    await store.send('dolore al petto');
    expect(store.messages().at(-1)?.serious).toBeTrue();
    expect(api.getHealthScore).not.toHaveBeenCalled();
    expect(store.score()).toBeNull();
  });

  it('tells the server that the comedy is over, even after a reload', async () => {
    replyWith({ serious: true }, { delta: '<p>Chiami il 112.</p>' });
    await createStore().send('dolore al petto');
    const restored = createStore();
    expect(restored.suspended()).toBeTrue();
    await restored.send('gomito');
    expect(api.streamReply.calls.allArgs()).toEqual([['dolore al petto', false], ['gomito', true]]);
  });

  it('saves the reply before the measurement, which a reload can interrupt', async () => {
    api.getHealthScore.and.returnValue(NEVER);
    const store = createStore();
    store.send('gomito');
    while (!store.measuring()) await Promise.resolve();
    expect(createStore().messages().length).toBe(3);
  });

  it('rolls the exchange back when the stream fails', async () => {
    api.streamReply.and.callFake(async function* () {
      yield { delta: '<p>Ah' };
      throw new Error('boom');
    });
    const store = createStore();
    expect(await store.send('gomito')).toBeFalse();
    expect(store.messages().length).toBe(1);
    expect(store.error()).not.toBeNull();
    expect(store.busy()).toBeFalse();
  });

  it('keeps the reply when the measurement fails', async () => {
    api.getHealthScore.and.returnValue(throwError(() => new Error('boom')));
    const store = createStore();
    expect(await store.send('gomito')).toBeTrue();
    expect(store.messages().length).toBe(3);
    expect(store.busy()).toBeFalse();
  });

  it('restores a saved consultation and clears it on reset', async () => {
    const first = createStore();
    await first.send('gomito');
    await first.paintPortrait();

    const restored = createStore();
    expect(restored.messages()).toEqual(first.messages());
    expect(restored.portrait()?.title).toBe('Titolo');

    await restored.reset();
    expect(createStore().messages().length).toBe(1);
  });
});
