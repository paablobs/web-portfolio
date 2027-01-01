import styles from './Contact.module.scss'
import { translate, type Language } from '../../i18n'
import { EMAIL, GITHUB_URL, LINKEDIN_URL } from '../../constants'

type ContactProps = {
    language: Language
}

const Contact = ({ language }: ContactProps) => {
    const { t } = translate(language)

    return (
        <div className={styles.contact} data-platform data-find='contact'>
            <p className={styles.contact__title}>{t('contact.tagline')}</p>
            <div className={styles.contact__actions}>
                <a className={styles.contact__link} href={`mailto:${EMAIL}`}>
                    {EMAIL}
                </a>
                <button
                    type='button'
                    className={`${styles.contact__link} ${styles['contact__link--copy']}`}
                    data-copy-email={EMAIL}
                    data-copied-label={t('contact.copied')}
                    data-failed-label={t('contact.copyFailed')}
                    hidden
                >
                    {t('contact.copyEmail')}
                </button>
                <a href={LINKEDIN_URL} target='_blank' rel='noopener noreferrer' className={styles.contact__link}>
                    {t('contact.linkedin')}
                </a>
                <a href={GITHUB_URL} target='_blank' rel='noopener noreferrer' className={styles.contact__link}>
                    {t('contact.github')}
                </a>
            </div>
            <span className={styles.contact__status} role='status' data-copy-status />
            <span className={styles.contact__location}>{t('contact.location')}</span>
        </div>
    )
}

export default Contact
