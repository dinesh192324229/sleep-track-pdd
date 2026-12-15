const BaseMobilePage = require('./BaseMobilePage');

class SoundscapeMobilePage extends BaseMobilePage {
  async playSoundscape() {
    return this.tapText('Play Soundscape');
  }

  async selectPreset(name) {
    return this.tapText(name);
  }
}

module.exports = SoundscapeMobilePage;
