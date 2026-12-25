// Pole „Místo“ u akce: volný text a pod ním tlačítka s obvyklými místy (options v public/admin/config.yml).
declare const CMS: any, createClass: any, h: any;

const tlacitko = (vybrane: boolean) => ({
  padding: '6px 12px', border: 0, borderRadius: '5px', cursor: 'pointer', font: 'inherit', fontSize: '13px', fontWeight: 500,
  background: vybrane ? '#3a69c7' : '#e8f5fe', color: vybrane ? '#fff' : '#3a69c7',
});

const Misto = createClass({
  render() {
    const { value, field, forID, classNameWrapper, onChange, setActiveStyle, setInactiveStyle } = this.props;
    const mista: string[] = field.get('options')?.toJS() ?? [];
    return h('div', {},
      h('input', {
        id: forID, className: classNameWrapper, type: 'text', value: value ?? '', autoComplete: 'off',
        onChange: (e: any) => onChange(e.target.value), onFocus: setActiveStyle, onBlur: setInactiveStyle,
      }),
      h('div', { role: 'group', 'aria-label': 'Obvyklá místa', style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' } },
        ...mista.map((m) => h('button', {
          type: 'button', style: tlacitko(m === value), 'aria-pressed': m === value, onClick: () => onChange(m),
        }, m))));
  },
});

CMS.registerWidget('misto', Misto);
