import { Link } from "react-router-dom";
const sections = [
["1. Introduction","ISEXY est un réseau social réservé aux adultes de 18 ans et plus. Les membres créent un profil, trouvent des interlocuteurs, échangent des messages avec traduction et effectuent des appels audio ou vidéo. Cette politique explique le traitement de vos renseignements et vos droits."],
["2. Responsable","ISEXY Inc. est présentée dans la politique anglaise comme l'exploitant canadien. Le responsable désigné par la direction est Pierre Lévesque, sous réserve de la formalisation de sa délégation. Contact : privacy@isexy.ca, Montréal, Québec, Canada."],
["3. Renseignements recueillis","Identité, date de naissance, genre, coordonnées, photos, biographie, intérêts, préférences, messages, renseignements de facturation traités par Stripe, commentaires et sondages. Les données techniques comprennent adresse IP, appareil, navigateur, système, fuseau horaire, utilisation et identifiants publicitaires. La localisation précise nécessite votre permission. Les renseignements sensibles facultatifs, dont l'orientation sexuelle si fournie, nécessitent un consentement explicite."],
["4. Finalités","Création et gestion du compte, communications, amélioration du service, paiements, sécurité, prévention de la fraude et des abus, obligations légales et marketing avec consentement révocable."],
["5. Fondements du traitement","Selon la législation applicable : exécution du contrat, intérêts légitimes lorsque permis et compatibles avec vos droits, consentement et obligations légales. Ces fondements ne remplacent pas les exigences de consentement applicables au Québec."],
["6. Communication","Certains éléments du profil sont visibles aux autres membres selon vos paramètres. Les fournisseurs peuvent comprendre hébergement, Stripe, analytique, assistance, messagerie, vérification d'identité et publicité TAKATAK ou Google AdSense pour les membres gratuits. Des communications peuvent également être nécessaires aux sociétés affiliées, pour la sécurité, les obligations légales ou une transaction d'entreprise."],
["7. Transferts internationaux","Les renseignements peuvent être traités hors de votre pays, notamment dans le cadre des échanges Canada–Cuba. Les mesures de protection et garanties contractuelles applicables doivent être évaluées selon les territoires concernés."],
["8. Sécurité","Les mesures décrites dans la politique anglaise comprennent chiffrement, authentification, évaluations de sécurité, contrôles d'accès, formation et réponse aux incidents. Aucun système ne garantit une sécurité absolue."],
["9. Conservation","La politique existante prévoit la conservation pendant la vie du compte, une période de sécurité de 90 jours après suppression, sept ans pour les documents de transaction lorsque requis, une durée supérieure pour certains dossiers de sécurité et une conservation des données anonymisées. Ces durées doivent être appliquées selon les obligations et finalités légitimes."],
["10. Vos droits","Vous pouvez demander l'accès, la rectification, la suppression lorsque applicable, la limitation du traitement, la portabilité dans un format structuré, vous opposer aux traitements lorsque la loi le permet et retirer votre consentement. Écrivez à privacy@isexy.ca. Les délais légaux applicables priment."],
["11. Témoins","Les témoins essentiels permettent le fonctionnement du service. Les choix facultatifs d'analytique, marketing et publicité peuvent être gérés dans la politique des témoins."],
["12. Publicité","La publicité vise les membres gratuits selon les conditions décrites dans la politique publicitaire. Les choix de consentement et les règles applicables doivent être respectés."],
["13. Mineurs","Le service est réservé aux adultes. Les renseignements recueillis auprès de mineurs doivent être traités conformément aux obligations applicables, notamment leur suppression lorsque requise."],
["14. Modifications","Les modifications importantes sont annoncées sur cette page. Consultez régulièrement la politique."],
["15. Avis régionaux","Les droits varient selon la juridiction. Au Canada, vous pouvez communiquer avec le Commissariat à la protection de la vie privée du Canada ou la Commission d'accès à l'information du Québec. Les résidents de l'EEE peuvent saisir leur autorité locale; les résidents californiens disposent des droits prévus par le CCPA. Les exigences cubaines applicables doivent également être respectées."],
["16. Contact","Pour toute demande de confidentialité : privacy@isexy.ca. Les demandes sont traitées selon les délais légaux applicables; les incidents sont évalués et signalés conformément aux obligations pertinentes."]
];
export function PrivacyFrench() {
 return <article lang="fr" className="space-y-5 text-sm">
 <h2 className="text-xl font-bold">Politique de confidentialité — version française</h2>
 <p className="text-muted-foreground">Version candidate à valider avant publication définitive.</p>
 {sections.map(([title,body])=><section key={title}><h3 className="font-semibold">{title}</h3><p>{body}</p></section>)}
 <Link className="underline" to="/cookie-policy">Politique et paramètres des témoins</Link>
 </article>;
}
