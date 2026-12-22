import ThemeChoice from './components/ThemeChoice';
import { BrainCircuit, Briefcase, ExternalLink, Github, Heart, Instagram, Linkedin, Music, Send, Sparkles } from 'lucide-react';
import Chat from './components/Chat';
import jerryPhoto from './assets/jerry.jpg';
import { jerryProfile } from './data/jerryProfile';

const socialIcons = {
  github: Github,
  linkedin: Linkedin,
  instagram: Instagram,
  portfolio: ExternalLink,
  support: Heart,
  snapchat: Send,
  music: Music,
  spotify: Music,
  farad: Briefcase,
  praehire: Briefcase,
  x: Sparkles,
  facebook: Sparkles,
  behance: BrainCircuit,
  youtube: Sparkles
};

const socialLabels = {
  music: 'All Music Platforms',
  spotify: 'Spotify'
};

const App = () => (
  <main className="app-root">
    <section className="app-hero">
      <img src={jerryPhoto} alt="Jerry Adedurin" className="hero-photo" />
      <div className="hero-shade" />
      <div className="hero-content">
        <nav className="top-nav">
          <div>
            <p>Mexty</p>
            <h1>Jerry Adedurin AI Twin</h1>
          </div>
          <div className="nav-actions"><ThemeChoice/>
            <a className="support-link" href={jerryProfile.supportUrl} target="_blank" rel="noreferrer">
              <Heart size={18} />
              <span>Support Jerry</span>
            </a>
            <a className="icon-link" href={jerryProfile.portfolioUrl} target="_blank" rel="noreferrer" aria-label="Open Jerry portfolio">
              <ExternalLink size={18} />
            </a>
          </div>
        </nav>

        <div className="hero-grid prompt-first">
          <Chat />
          <div className="hero-copy">
            <p className="hero-badge">B.Sc. Computer Science, Magna Cum Laude. AI Engineer. Software Engineer. Founder of Prae Autonomous Systems.</p>
            <h2>Chat with Jerronce.</h2>
            <p className="hero-lede">
              Mexty answers as Jerry's digital twin: who he is, Prae Autonomous Systems, live apps,
              AI products, UI/UX, music as Jerronce, Roblox worlds, resilience, and the global mission.
            </p>
            <div className="metric-grid">
              {['AI/ML', 'UI/UX', 'Live Apps', 'Music'].map((label) => (
                <div key={label} className="metric-pill">{label}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="profile-section">
      <div>
        <p className="section-kicker">Profile Memory</p>
        <h2 className="section-title">The facts Mexty is allowed to know.</h2>
      </div>
      <div className="memory-grid">
        {jerryProfile.highlights.map((item) => (
          <article className="memory-card" key={item}>{item}</article>
        ))}
      </div>
    </section>

    <section className="profile-section">
<section className="founder-media" id="founder-media" aria-labelledby="founder-media-heading">
  <h2 id="founder-media-heading">Founder in the Media</h2>
  <div className="media-list">
    <article className="media-card">
      <p><strong>BusinessDay</strong> · <time dateTime="2026-10-23">23 October 2026</time></p>
      <h3 data-historical-title="true">Stroke survivor resumes Computer Science degree through UoPeople</h3>
      <p>A profile of Jeremiah Adedurin’s education and work building Prae Autonomous Systems products.</p>
      <a href="https://businessday.ng/news/article/stroke-survivor-resumes-computer-science-degree-through-uopeople/" target="_blank" rel="noopener noreferrer">Read the BusinessDay feature</a>
    </article>
    <article className="media-card">
      <p><strong>University of the People · Student Stories</strong></p>
      <h3 data-historical-title="true">“UoPeople Was the Only University That Felt Possible”: Jeremiah A., a Computer Science Student from Nigeria</h3>
      <p>The university’s account of Jeremiah’s learning journey and product-building work.</p>
      <a href="https://www.uopeople.edu/student-experience/student-life/student-stories/jeremiah-a-uopeople-student-stories/" target="_blank" rel="noopener noreferrer">Read the university story</a>
    </article>
  </div>
  <p className="media-context">Original headlines describe the time of publication. Jeremiah is now a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), of University of the People. These features do not imply publisher endorsement of Prae Autonomous Systems or its products.</p>
</section>
    </section>

    <section className="sync-section">
      <div className="sync-inner">
        <div>
          <p className="section-kicker">Global Backing</p>
          <h2 className="section-title">Support the builds, the studio, and the next launch.</h2>
          <p className="sync-copy">
            Jerry deals strictly in USD for global backing. Every dollar goes toward high-level
            tech builds and essential professional audio gear, including the next studio microphone upgrade.
          </p>
          <a className="large-support-link" href={jerryProfile.supportUrl} target="_blank" rel="noreferrer">
            <Heart size={18} />
            <span>Support Jerry on Flutterwave</span>
          </a>
        </div>
        <div className="social-grid">
          {Object.entries(jerryProfile.links).map(([name, url]) => {
            const Icon = socialIcons[name] || Sparkles;
            return (
              <a className="social-link" key={name} href={url} target="_blank" rel="noreferrer">
                <Icon size={18} />
                <span>{socialLabels[name] || name}</span>
              </a>
            );
          })}
        </div>
      </div>
    </section>

    <footer className="site-footer">
      Customer support: <a href="mailto:support@praetechnologies.online">support@praetechnologies.online</a>. Mexty is Jerry Adedurin's digital AI twin. For privacy, use the site contact form or Jerry's official social links.
    </footer>
  </main>
);

export default App;

