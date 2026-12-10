export type DecisionKind = 'claim_approved' | 'claim_merged' | 'claim_rejected'
  | 'submission_approved' | 'submission_rejected' | 'correction_approved' | 'correction_rejected'

function labels(
  [message, close, resume, closeError, deletionHint, unknownLanguage]: [string, string, string, string, string, string],
  [claim_approved, claim_merged, claim_rejected, submission_approved, submission_rejected,
    correction_approved, correction_rejected]: [string, string, string, string, string, string, string],
  [admin, search, find, noMatches, subject, body, preview, confirmSend, cancel, sent, pending,
    noPending, retract, confirmRetract, unavailable, error]: [
    string, string, string, string, string, string, string, string, string, string, string,
    string, string, string, string, string
  ],
) {
  return {
    message, close, resume, closeError, deletionHint, unknownLanguage,
    decisions: { claim_approved, claim_merged, claim_rejected, submission_approved, submission_rejected,
      correction_approved, correction_rejected } satisfies Record<DecisionKind, string>,
    admin, search, find, noMatches, subject, body, preview, confirmSend, cancel, sent, pending,
    noPending, retract, confirmRetract, unavailable, error,
  }
}

const translations = {
  de: labels(
    ['Persönliche Mitteilung', 'Schließen', 'Offene Mitteilung anzeigen', 'Die Mitteilung konnte nicht geschlossen werden. Bitte erneut versuchen.', 'Beim Schließen wird diese Mitteilung endgültig gelöscht.', 'Bevorzugte Sprache unbekannt'],
    ['Profilübernahme genehmigt', 'Profil übernommen und zusammengeführt', 'Profilanfrage abgelehnt', 'Wanderung genehmigt', 'Wanderung abgelehnt', 'Korrektur genehmigt', 'Korrekturanfrage abgelehnt'],
    ['Benutzernachrichten', 'Öffentlicher Profilname', 'Suchen', 'Keine passenden Mitglieder gefunden.', 'Betreff', 'Nachricht', 'Vorschau', 'Nachricht senden', 'Abbrechen', 'Nachricht wurde zur Zustellung gespeichert.', 'Ausstehende Nachrichten', 'Keine ausstehenden Nachrichten.', 'Zurückziehen', 'Diese Nachricht zurückziehen?', 'Die Nachricht kann nicht mehr zurückgezogen werden.', 'Die Aktion ist fehlgeschlagen. Bitte erneut versuchen.'],
  ),
  en: labels(
    ['Personal message', 'Close', 'Open pending message', 'The message could not be closed. Please try again.', 'Closing permanently deletes this message.', 'Preferred language unknown'],
    ['Profile claim approved', 'Profile claimed and merged', 'Profile request declined', 'Hike approved', 'Hike declined', 'Correction approved', 'Correction request declined'],
    ['Member messages', 'Public profile name', 'Search', 'No matching members found.', 'Subject', 'Message', 'Preview', 'Send message', 'Cancel', 'Message queued for delivery.', 'Pending messages', 'No pending messages.', 'Withdraw', 'Withdraw this message?', 'This message can no longer be withdrawn.', 'The action failed. Please try again.'],
  ),
  fr: labels(
    ['Message personnel', 'Fermer', 'Ouvrir le message en attente', 'Impossible de fermer le message. Réessayez.', 'La fermeture supprime définitivement ce message.', 'Langue préférée inconnue'],
    ['Demande de reprise du profil acceptée', 'Profil repris et fusionné', 'Demande de reprise du profil refusée', 'Randonnée acceptée', 'Randonnée refusée', 'Correction acceptée', 'Demande de correction refusée'],
    ['Messages aux membres', 'Nom public du profil', 'Rechercher', 'Aucun membre correspondant.', 'Objet', 'Message', 'Aperçu', 'Envoyer le message', 'Annuler', 'Message mis en attente de distribution.', 'Messages en attente', 'Aucun message en attente.', 'Retirer', 'Retirer ce message ?', 'Ce message ne peut plus être retiré.', 'L’action a échoué. Réessayez.'],
  ),
  nl: labels(
    ['Persoonlijk bericht', 'Sluiten', 'Open het openstaande bericht', 'Het bericht kon niet worden gesloten. Probeer het opnieuw.', 'Door dit bericht te sluiten verwijder je het definitief.', 'Voorkeurstaal onbekend'],
    ['Profielclaim goedgekeurd', 'Profiel geclaimd en samengevoegd', 'Profielaanvraag afgewezen', 'Wandeling goedgekeurd', 'Wandeling afgewezen', 'Correctie goedgekeurd', 'Correctieverzoek afgewezen'],
    ['Berichten aan leden', 'Openbare profielnaam', 'Zoeken', 'Geen passende leden gevonden.', 'Onderwerp', 'Bericht', 'Voorbeeld', 'Bericht versturen', 'Annuleren', 'Bericht staat klaar voor bezorging.', 'Openstaande berichten', 'Geen openstaande berichten.', 'Intrekken', 'Dit bericht intrekken?', 'Dit bericht kan niet meer worden ingetrokken.', 'De actie is mislukt. Probeer het opnieuw.'],
  ),
  pl: labels(
    ['Wiadomość osobista', 'Zamknij', 'Otwórz oczekującą wiadomość', 'Nie udało się zamknąć wiadomości. Spróbuj ponownie.', 'Zamknięcie trwale usuwa tę wiadomość.', 'Nieznany język preferowany'],
    ['Przejęcie profilu zatwierdzone', 'Profil przejęto i połączono', 'Wniosek o przejęcie profilu odrzucony', 'Wędrówka zatwierdzona', 'Wędrówka odrzucona', 'Korekta zatwierdzona', 'Wniosek o korektę odrzucony'],
    ['Wiadomości do członków', 'Publiczna nazwa profilu', 'Szukaj', 'Nie znaleziono pasujących członków.', 'Temat', 'Wiadomość', 'Podgląd', 'Wyślij wiadomość', 'Anuluj', 'Wiadomość oczekuje na dostarczenie.', 'Oczekujące wiadomości', 'Brak oczekujących wiadomości.', 'Wycofaj', 'Wycofać tę wiadomość?', 'Nie można już wycofać tej wiadomości.', 'Operacja nie powiodła się. Spróbuj ponownie.'],
  ),
  it: labels(
    ['Messaggio personale', 'Chiudi', 'Apri il messaggio in attesa', 'Impossibile chiudere il messaggio. Riprova.', 'La chiusura elimina definitivamente questo messaggio.', 'Lingua preferita sconosciuta'],
    ['Richiesta di assegnazione del profilo approvata', 'Profilo assegnato e unificato', 'Richiesta di assegnazione del profilo respinta', 'Escursione approvata', 'Escursione respinta', 'Correzione approvata', 'Richiesta di correzione respinta'],
    ['Messaggi ai membri', 'Nome pubblico del profilo', 'Cerca', 'Nessun membro corrispondente.', 'Oggetto', 'Messaggio', 'Anteprima', 'Invia messaggio', 'Annulla', 'Messaggio in attesa di consegna.', 'Messaggi in attesa', 'Nessun messaggio in attesa.', 'Ritira', 'Ritirare questo messaggio?', 'Questo messaggio non può più essere ritirato.', 'Operazione non riuscita. Riprova.'],
  ),
  es: labels(
    ['Mensaje personal', 'Cerrar', 'Abrir mensaje pendiente', 'No se pudo cerrar el mensaje. Inténtalo de nuevo.', 'Al cerrar el mensaje, se elimina de forma definitiva.', 'Idioma preferido desconocido'],
    ['Solicitud para reclamar el perfil aprobada', 'Perfil reclamado y fusionado', 'Solicitud para reclamar el perfil rechazada', 'Caminata aprobada', 'Caminata rechazada', 'Corrección aprobada', 'Solicitud de corrección rechazada'],
    ['Mensajes para miembros', 'Nombre público del perfil', 'Buscar', 'No se encontraron miembros.', 'Asunto', 'Mensaje', 'Vista previa', 'Enviar mensaje', 'Cancelar', 'Mensaje en cola para su entrega.', 'Mensajes pendientes', 'No hay mensajes pendientes.', 'Retirar', '¿Retirar este mensaje?', 'Ya no se puede retirar este mensaje.', 'Error en la operación. Inténtalo de nuevo.'],
  ),
  cs: labels(
    ['Osobní zpráva', 'Zavřít', 'Otevřít čekající zprávu', 'Zprávu se nepodařilo zavřít. Zkuste to znovu.', 'Zavřením se tato zpráva trvale odstraní.', 'Preferovaný jazyk není známý'],
    ['Převzetí profilu schváleno', 'Profil převzat a sloučen', 'Žádost o převzetí profilu zamítnuta', 'Túra schválena', 'Túra zamítnuta', 'Oprava schválena', 'Žádost o opravu zamítnuta'],
    ['Zprávy členům', 'Veřejné jméno profilu', 'Hledat', 'Nenalezeni žádní odpovídající členové.', 'Předmět', 'Zpráva', 'Náhled', 'Odeslat zprávu', 'Zrušit', 'Zpráva čeká na doručení.', 'Čekající zprávy', 'Žádné čekající zprávy.', 'Stáhnout', 'Stáhnout tuto zprávu?', 'Tuto zprávu již nelze stáhnout.', 'Akce se nezdařila. Zkuste to znovu.'],
  ),
}

export function notificationLabels(locale: string) {
  return Object.hasOwn(translations, locale) ? translations[locale as keyof typeof translations] : translations.en
}
