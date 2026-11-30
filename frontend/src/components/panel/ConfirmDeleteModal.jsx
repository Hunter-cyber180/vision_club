import Icon from "../Icon";
import Modal from "../Modal";

// مودال تأیید حذف (مشترک بین گزارش کار و تحلیل آزمون)
export default function ConfirmDeleteModal({ open, title, text, busy, onClose, onConfirm }) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      footer={
        <>
          <button className="btn btn-ghost" disabled={busy} onClick={onClose}>انصراف</button>
          <button className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            <Icon name="trashBin" /> {busy ? "در حال حذف..." : "بله، حذف کن"}
          </button>
        </>
      }
    >
      <div className="modal-warn-ico"><Icon name="alertTri" /></div>
      <p className="center">{text}<br />این عملیات غیرقابل بازگشته و بازخوردهای مشاور هم حذف می‌شن.</p>
    </Modal>
  );
}
