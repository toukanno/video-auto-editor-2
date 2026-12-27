import React, { useState } from 'react';

const api = window.electronAPI.localExport;

export default function LocalExport() {
  const [media, setMedia] = useState([]);
  const [script, setScript] = useState('');
  const [duration, setDuration] = useState(45);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [output, setOutput] = useState('');

  async function perform(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function select() {
    perform(async () => {
      const selected = await api.select();
      if (selected.length) setMedia(selected);
    });
  }

  async function submit(event) {
    event.preventDefault();
    setOutput('');
    await perform(async () => {
      const result = await api.render({ ids: media.map(item => item.id), script, duration: Number(duration) });
      if (result.error) throw new Error(result.error);
      if (result.path) setOutput(result.path);
    });
  }

  function move(index, offset) {
    setMedia(previous => {
      const next = [...previous];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }

  return (
    <section className="project-form">
      <h2>素材からMP4を書き出す</h2>
      <p>素材を上から順に配置し、台本から日本語ナレーションと字幕を作ります。素材の元音声は消音します。</p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>素材と台本</legend>
          <button type="button" className="btn btn-ghost" onClick={select}>スクショ・画面録画を選ぶ</button>
          <ol>
            {media.map((item, index) => (
              <li key={item.id}>
                {item.name}{' '}
                <button type="button" disabled={!index} onClick={() => move(index, -1)} aria-label={item.name + 'を上へ'}>↑</button>{' '}
                <button type="button" disabled={index === media.length - 1} onClick={() => move(index, 1)} aria-label={item.name + 'を下へ'}>↓</button>
              </li>
            ))}
          </ol>
          <div className="form-group">
            <label htmlFor="local-script">台本（字幕1枚につき1行）</label>
            <textarea id="local-script" rows={7} maxLength={4000} value={script} onChange={event => setScript(event.target.value)} required />
          </div>
          <div className="form-group">
            <label htmlFor="local-duration">長さ（30〜60秒）</label>
            <input id="local-duration" type="number" value={duration} min={30} max={60} step={1} onChange={event => setDuration(event.target.value)} required />
          </div>
          <button className="btn btn-primary" disabled={!media.length || !script.trim()}>
            {busy ? '処理中…' : 'MP4を書き出す'}
          </button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {output && <p role="status">保存しました {output}</p>}
    </section>
  );
}
