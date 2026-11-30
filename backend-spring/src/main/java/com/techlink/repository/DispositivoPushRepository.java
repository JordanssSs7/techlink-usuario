package com.techlink.repository;

import com.techlink.model.DispositivoPush;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

// HU-39: celulares registrados para recibir notificaciones push.
public interface DispositivoPushRepository extends JpaRepository<DispositivoPush, Integer> {

    List<DispositivoPush> findByIdUsuario(Integer idUsuario);

    Optional<DispositivoPush> findByToken(String token);

    long deleteByToken(String token);
}
