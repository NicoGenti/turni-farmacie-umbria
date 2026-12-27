"""Validazione degli URL delle fonti PDF (controllo di sicurezza condiviso).

Gli href estratti dalla pagina Federfarma sono input non fidato: prima di
concatenarli a BASE devono essere path relativi semplici, altrimenti un href
malizioso (scheme assoluto, userinfo '@', protocol-relative '//', backslash)
oprebbe cambiare host o scheme dell'URL risultante.
"""


def path_relativo(href):
    """True solo per path relativi semplici che iniziano con '/' singolo."""
    return (isinstance(href, str) and href.startswith('/')
            and not href.startswith('//') and '\\' not in href and '@' not in href)


def url_fonte(base, path):
    """Concatena base e path solo se il path e' relativo semplice, altrimenti ValueError."""
    if not path_relativo(path):
        raise ValueError(f'URL fonte non relativo, rifiutato: {path!r}')
    return base + path
