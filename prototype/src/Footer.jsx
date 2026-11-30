// 페이지 맨 아래의 푸터. 랜딩은 어두운 바탕(Figma 3790:419), 세계관 페이지는 밝은 바탕(Figma 3782:1893)을 쓴다.
const PRODUCERS = [['정아린', 'Arin Jung'], ['권지민', 'Jimin Kwon'], ['윤유빈', 'Yubin Yoon'], ['이민석', 'Minseok Lee'], ['조효진', 'Hyojin Jo']]
const THANKS = [['김혜수', 'Advisor']]
const CONTACT = 'aiworkshop2026a@gmail.com'

export default function Footer({ dark }) {
  return (
    <footer className={`ft${dark ? ' dark' : ''}`}>
      <div className="ft-brand">
        <div>
          <strong>Human Quotient</strong>
          <p>우리는 얼마나 인간다운가요?</p>
        </div>
        <small>© 2026 Human Quotient All rights reserved.</small>
      </div>
      <div className="ft-credits">
        <div>
          <h4>Contact</h4>
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
        </div>
        <div>
          <h4>Producer</h4>
          <ul>{PRODUCERS.map(([ko, en]) => <li key={ko}><span>{ko}</span><em>{en}</em></li>)}</ul>
        </div>
        <div>
          <h4>Thanks to</h4>
          <ul>{THANKS.map(([ko, en]) => <li key={ko}><span>{ko}</span><em>{en}</em></li>)}</ul>
        </div>
      </div>
    </footer>
  )
}
