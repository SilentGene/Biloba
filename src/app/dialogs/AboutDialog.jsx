import { Modal } from "antd";
import { currentPlatformName, currentYear } from "../appInfo.js";
import { useAppContext } from "../AppContext.js";

export function AboutDialog() {
  const { aboutOpen, appVersion, setAboutOpen } = useAppContext();
  return (
    <Modal
      className="about-modal"
      open={aboutOpen}
      title={null}
      footer={null}
      width={390}
      centered
      onCancel={() => setAboutOpen(false)}
    >
      <div className="about-content">
        <img src="/logo-360px.png" alt="Biloba application icon" />
        <h2>Biloba</h2>
        <p className="about-platform">{currentPlatformName()} · Version {appVersion}</p>
        <p className="about-copyright">Copyright © 2025-{currentYear} Heyu Lin. All rights reserved.</p>
      </div>
    </Modal>
  );
}
